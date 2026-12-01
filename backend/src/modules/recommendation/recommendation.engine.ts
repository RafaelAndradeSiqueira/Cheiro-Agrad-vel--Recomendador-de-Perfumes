import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { RANKING_CONFIG } from '../../config/ranking.config';
import { clamp } from '../../common/utils/text';
import { weightedMean } from '../../common/utils/vector';
import { Occasion, RecommendationMode, RecommendationStatus } from '../../generated/prisma/enums';
import { CHARACTER_LABELS, OCCASION_LABELS } from '../catalog/i18n/labels.pt-BR';
import { EmbeddingRepository } from '../embeddings/embedding.repository';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import { selectDiverse } from './diversity/mmr';
import { FavoritesProfileBuilder } from './profile/favorites-profile.builder';
import { PreferencesProfileBuilder } from './profile/preferences-profile.builder';
import { HybridRanker } from './ranking/hybrid-ranker';
import { CandidateRetriever } from './retrieval/candidate-retriever';
import {
  PreferenceProfile,
  PreferencesInput,
  RankedCandidate,
  RecommendationModifiers,
  UserSignals,
} from './recommendation.types';

const NEUTRAL_INTENSITY = 0.5;
const STRUCTURAL_FALLBACK_SIZE = 12;

export interface EngineRequest {
  mode: RecommendationMode;
  favoritePerfumeIds?: string[];
  preferences?: PreferencesInput;
  occasions: Occasion[];
  modifiers?: RecommendationModifiers;
  signals: UserSignals;
}

export interface EngineResult {
  profile: PreferenceProfile;
  status: RecommendationStatus;
  selected: RankedCandidate[];
  ranked: RankedCandidate[];
  candidatesEvaluated: number;
  relevantCount: number;
  embeddingModel: string;
}

@Injectable()
export class RecommendationEngine {
  private readonly ranker = new HybridRanker(RANKING_CONFIG);

  constructor(
    private readonly favoritesBuilder: FavoritesProfileBuilder,
    private readonly preferencesBuilder: PreferencesProfileBuilder,
    private readonly retriever: CandidateRetriever,
    private readonly embeddingRepository: EmbeddingRepository,
    private readonly embeddings: EmbeddingsService,
  ) {}

  async recommend(request: EngineRequest): Promise<EngineResult> {
    const model = this.embeddings.activeModel;
    await this.ensureCatalogIsEmbedded();

    const profile = await this.buildProfile(request, model);
    this.applyOccasions(profile, request.occasions);
    this.applyExclusions(profile, request.signals, request.modifiers);
    this.applyModifiers(profile, request.modifiers);
    await this.attachFeedbackVectors(profile, request.signals, model);
    await this.ensureQueryVector(profile, model);
    this.blendQueryWithLikedPerfumes(profile);

    const candidates = await this.retriever.retrieve(profile, model);
    const ranked = this.ranker.rank(candidates, profile);
    const relevant = ranked.filter((item) => item.finalScore >= RANKING_CONFIG.minFinalScore);
    const selected = selectDiverse(relevant, {
      size: RANKING_CONFIG.resultSize,
      ...RANKING_CONFIG.diversity,
    });
    const status =
      selected.length >= RANKING_CONFIG.minResults
        ? RecommendationStatus.OK
        : RecommendationStatus.INSUFFICIENT;

    return {
      profile,
      status,
      selected,
      ranked,
      candidatesEvaluated: candidates.length,
      relevantCount: relevant.length,
      embeddingModel: model,
    };
  }

  private async ensureCatalogIsEmbedded(): Promise<void> {
    const status = await this.embeddings.status();
    if (status.embedded === 0) {
      throw new ServiceUnavailableException(
        'O catálogo ainda não possui embeddings. Configure a OPENROUTER_API_KEY e rode a sincronização.',
      );
    }
  }

  private buildProfile(request: EngineRequest, model: string): Promise<PreferenceProfile> {
    if (request.mode === RecommendationMode.FAVORITES) {
      return this.favoritesBuilder.build(request.favoritePerfumeIds ?? [], model);
    }
    return this.preferencesBuilder.build(request.preferences!);
  }

  private applyOccasions(profile: PreferenceProfile, occasions: Occasion[]): void {
    profile.occasions = [...new Set(occasions)];
    const labels = profile.occasions.map((occasion) => OCCASION_LABELS[occasion]);
    profile.summary.push(`Ocasiões: ${labels.join(', ')}`);
  }

  private applyExclusions(
    profile: PreferenceProfile,
    signals: UserSignals,
    modifiers: RecommendationModifiers = {},
  ): void {
    const excluded = [
      ...signals.knownPerfumeIds,
      ...signals.dislikedPerfumeIds,
      ...(modifiers.excludePerfumeIds ?? []),
    ];
    excluded.forEach((id) => profile.excludeIds.add(id));
    signals.savedDislikedNoteIds.forEach((id) => profile.dislikedNotes.add(id));
  }

  private applyModifiers(
    profile: PreferenceProfile,
    modifiers: RecommendationModifiers = {},
  ): void {
    if (modifiers.boostCharacters?.length) {
      modifiers.boostCharacters.forEach((tag) => profile.characters.set(tag, 1));
      const labels = modifiers.boostCharacters.map((tag) => CHARACTER_LABELS[tag] ?? tag);
      profile.summary.push(`Refinamento: mais ${labels.join('/')}`);
    }

    if (modifiers.intensityDelta) {
      const baseline = profile.desiredIntensity ?? NEUTRAL_INTENSITY;
      profile.desiredIntensity = clamp(baseline + modifiers.intensityDelta);
      profile.intensityWeightOverride = RANKING_CONFIG.modifiers.intensityBoostWeight;
      profile.summary.push('Refinamento: fragrância mais intensa');
    }
  }

  private async attachFeedbackVectors(
    profile: PreferenceProfile,
    signals: UserSignals,
    model: string,
  ): Promise<void> {
    const vectors = await this.embeddingRepository.getVectors(
      [...signals.likedPerfumeIds, ...signals.dislikedPerfumeIds],
      model,
    );
    const vectorsOf = (ids: string[]) =>
      ids.map((id) => vectors.get(id)).filter((vector): vector is number[] => !!vector);

    profile.likedVectors = vectorsOf(signals.likedPerfumeIds);
    profile.dislikedVectors = vectorsOf(signals.dislikedPerfumeIds);
  }

  private async ensureQueryVector(profile: PreferenceProfile, model: string): Promise<void> {
    if (profile.queryVector.length > 0) return;

    const ids = await this.retriever.structuralCandidateIds(profile, STRUCTURAL_FALLBACK_SIZE);
    const vectors = [...(await this.embeddingRepository.getVectors(ids, model)).values()];
    if (vectors.length === 0) {
      throw new ServiceUnavailableException(
        'Não foi possível montar o perfil de busca agora. Tente novamente.',
      );
    }
    profile.queryVector = weightedMean(vectors);
  }

  private blendQueryWithLikedPerfumes(profile: PreferenceProfile): void {
    if (profile.likedVectors.length === 0) return;
    const blend = RANKING_CONFIG.feedback.queryBlend;
    const likedCentroid = weightedMean(profile.likedVectors);
    profile.queryVector = weightedMean([profile.queryVector, likedCentroid], [1 - blend, blend]);
  }
}
