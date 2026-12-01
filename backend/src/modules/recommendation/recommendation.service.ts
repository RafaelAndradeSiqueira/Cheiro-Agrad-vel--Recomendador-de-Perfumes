import { Injectable, NotFoundException } from '@nestjs/common';
import { RANKING_CONFIG } from '../../config/ranking.config';
import { ExplanationSource, RecommendationMode } from '../../generated/prisma/enums';
import { PerfumeFactsRepository } from '../catalog/perfume-facts';
import { ExplanationResult } from '../explanation/explanation.types';
import { ExplanationService } from '../explanation/explanation.service';
import { CLASSIFIER_VERSION, FeaturesService } from '../features/features.service';
import { CreateRecommendationDto, RefineRecommendationDto } from './dto/recommendation.dto';
import { toExplanationInput } from './explanation-input.mapper';
import { EngineResult, RecommendationEngine } from './recommendation.engine';
import { RecommendationView, toRecommendationView } from './recommendation.presenter';
import { RecommendationRepository, StoredInput } from './recommendation.repository';
import { planRefinement, RecommendationPlan } from './refinement.planner';
import { UserSignalsRepository } from './user-signals.repository';

interface RunRequest extends RecommendationPlan {
  userId: string;
  parentRequestId: string | null;
  refinement: string | null;
}

function storedInputFrom(dto: CreateRecommendationDto): StoredInput {
  if (dto.mode === RecommendationMode.FAVORITES) {
    return { favoritePerfumeIds: dto.favoritePerfumeIds };
  }
  return {
    preferences: {
      families: dto.preferences?.families ?? [],
      likedNoteIds: dto.preferences?.likedNoteIds ?? [],
      dislikedNoteIds: dto.preferences?.dislikedNoteIds ?? [],
      styles: dto.preferences?.styles ?? [],
      intensity: dto.preferences?.intensity ?? null,
    },
  };
}

function toSavedItems(result: EngineResult, explanation: ExplanationResult) {
  return result.selected.map((ranked, index) => {
    const text = explanation.items.get(ranked.candidate.facts.id);
    return {
      perfumeId: ranked.candidate.facts.id,
      rank: index + 1,
      finalScore: ranked.finalScore,
      compatibility: ranked.compatibility,
      scoreBreakdown: ranked.breakdown,
      occasionFit: ranked.occasionFit,
      reason: text?.reason ?? '',
      occasionNote: text?.occasionNote ?? null,
      highlightedNotes: text?.highlightedNotes ?? [],
    };
  });
}

@Injectable()
export class RecommendationService {
  constructor(
    private readonly engine: RecommendationEngine,
    private readonly explanation: ExplanationService,
    private readonly signals: UserSignalsRepository,
    private readonly repository: RecommendationRepository,
    private readonly facts: PerfumeFactsRepository,
    private readonly features: FeaturesService,
  ) {}

  create(userId: string, dto: CreateRecommendationDto): Promise<RecommendationView> {
    return this.run({
      userId,
      mode: dto.mode,
      input: storedInputFrom(dto),
      occasions: dto.occasions,
      parentRequestId: null,
      refinement: null,
    });
  }

  async refine(
    userId: string,
    requestId: string,
    dto: RefineRecommendationDto,
  ): Promise<RecommendationView> {
    const parent = await this.repository.findOwned(userId, requestId);
    if (!parent) throw new NotFoundException('Recomendação não encontrada.');

    const plan = planRefinement(
      {
        mode: parent.mode,
        input: parent.input as unknown as StoredInput,
        occasions: parent.occasions,
        items: parent.items,
      },
      dto,
    );
    return this.run({ userId, ...plan, parentRequestId: parent.id, refinement: dto.type });
  }

  async get(userId: string, id: string): Promise<RecommendationView> {
    const record = await this.repository.findOwned(userId, id);
    if (!record) throw new NotFoundException('Recomendação não encontrada.');

    const perfumeIds = record.items.map((item) => item.perfumeId);
    const [facts, derived] = await Promise.all([
      this.facts.loadMap(perfumeIds),
      this.features.loadDerived(perfumeIds),
    ]);
    return toRecommendationView(record, facts, derived);
  }

  async list(userId: string, page: number, pageSize: number) {
    const { total, rows } = await this.repository.listOwned(userId, page, pageSize);
    return {
      page,
      pageSize,
      total,
      items: rows.map((row) => ({
        id: row.id,
        mode: row.mode,
        status: row.status,
        occasions: row.occasions,
        summary: row.summary,
        refinement: row.refinement,
        parentRequestId: row.parentRequestId,
        createdAt: row.createdAt,
        itemCount: row._count.items,
        topPerfumes: row.items.map((item) => ({
          id: item.perfume.id,
          name: item.perfume.name,
          house: item.perfume.house.name,
          family: item.perfume.family,
          compatibility: item.compatibility,
        })),
      })),
    };
  }

  private async run(request: RunRequest): Promise<RecommendationView> {
    const { userId, mode, input, occasions } = request;
    const signals = await this.signals.load(userId);
    const result = await this.engine.recommend({
      mode,
      favoritePerfumeIds: input.favoritePerfumeIds,
      preferences: input.preferences,
      occasions,
      modifiers: input.modifiers,
      signals,
    });
    const explanation = await this.explanation.explain(toExplanationInput(result));

    const id = await this.repository.save({
      userId,
      mode,
      input,
      occasions,
      parentRequestId: request.parentRequestId,
      refinement: request.refinement,
      status: result.status,
      summary: explanation.summary,
      rankingVersion: RANKING_CONFIG.version,
      classifierVersion: CLASSIFIER_VERSION,
      embeddingModel: result.embeddingModel,
      explanationSource: ExplanationSource[explanation.source],
      llmModel: explanation.model,
      items: toSavedItems(result, explanation),
    });
    return this.get(userId, id);
  }
}
