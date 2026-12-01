import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { weightedMean } from '../../../common/utils/vector';
import { RecommendationMode } from '../../../generated/prisma/enums';
import { FAMILY_LABELS, label } from '../../catalog/i18n/labels.pt-BR';
import { PerfumeFactsRepository, POSITION_WEIGHTS } from '../../catalog/perfume-facts';
import { EmbeddingRepository } from '../../embeddings/embedding.repository';
import { FeaturesService } from '../../features/features.service';
import { PreferenceProfile } from '../recommendation.types';
import { normalizeWeights } from './profile.utils';

@Injectable()
export class FavoritesProfileBuilder {
  constructor(
    private readonly facts: PerfumeFactsRepository,
    private readonly features: FeaturesService,
    private readonly embeddings: EmbeddingRepository,
  ) {}

  async build(perfumeIds: string[], model: string): Promise<PreferenceProfile> {
    const unique = [...new Set(perfumeIds)];
    const seeds = await this.facts.load(unique);
    if (seeds.length !== unique.length) {
      throw new BadRequestException('Um ou mais perfumes favoritos não existem no catálogo.');
    }
    const [vectors, derived] = await Promise.all([
      this.embeddings.getVectors(unique, model),
      this.features.loadDerived(unique),
    ]);
    if (vectors.size !== unique.length) {
      throw new ServiceUnavailableException(
        'Os embeddings do catálogo ainda não foram gerados. Execute a sincronização de embeddings e tente novamente.',
      );
    }

    const n = seeds.length;
    const positiveNotes = new Map<string, number>();
    const noteNames = new Map<string, string>();
    const families = new Map<string, number>();
    const characters = new Map<string, number>();
    for (const seed of seeds) {
      const perSeed = new Map<string, number>();
      for (const note of seed.notes) {
        perSeed.set(
          note.noteId,
          Math.max(perSeed.get(note.noteId) ?? 0, POSITION_WEIGHTS[note.position]),
        );
        noteNames.set(note.noteId, note.labelPt ?? note.name);
      }
      perSeed.forEach((w, id) => positiveNotes.set(id, (positiveNotes.get(id) ?? 0) + w / n));
      families.set(seed.family, (families.get(seed.family) ?? 0) + 1 / n);
      if (seed.secondaryFamily) {
        families.set(seed.secondaryFamily, (families.get(seed.secondaryFamily) ?? 0) + 0.5 / n);
      }
      seed.characters.forEach((tag) => characters.set(tag, (characters.get(tag) ?? 0) + 1 / n));
    }

    const intensities = unique
      .map((id) => derived.get(id)?.intensityScore)
      .filter((v): v is number => v !== undefined);
    const strongestNotes = [...positiveNotes.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([id]) => noteNames.get(id));

    return {
      mode: RecommendationMode.FAVORITES,
      queryVector: weightedMean(unique.map((id) => vectors.get(id)!)),
      positiveNotes,
      noteNames,
      families: normalizeWeights(families),
      characters,
      desiredIntensity: intensities.length
        ? intensities.reduce((s, v) => s + v, 0) / intensities.length
        : null,
      intensityWeightOverride: null,
      dislikedNotes: new Set(),
      occasions: [],
      excludeIds: new Set(unique),
      seedIds: unique,
      likedVectors: [],
      dislikedVectors: [],
      summary: [
        `Perfumes favoritos: ${seeds.map((s) => `${s.name} (${s.houseName})`).join('; ')}`,
        `Famílias dos favoritos: ${[...new Set(seeds.map((s) => label(FAMILY_LABELS, s.family)))].join(', ')}`,
        `Notas mais marcantes nos favoritos: ${strongestNotes.join(', ')}`,
      ],
      queryVectorSource: 'seed-centroid',
    };
  }
}
