import { Injectable } from '@nestjs/common';
import { RANKING_CONFIG } from '../../../config/ranking.config';
import { cosineSimilarity } from '../../../common/utils/vector';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { PerfumeFactsRepository } from '../../catalog/perfume-facts';
import { EmbeddingRepository } from '../../embeddings/embedding.repository';
import { FeaturesService } from '../../features/features.service';
import { Candidate, PreferenceProfile } from '../recommendation.types';

@Injectable()
export class CandidateRetriever {
  constructor(
    private readonly prisma: PrismaService,
    private readonly facts: PerfumeFactsRepository,
    private readonly features: FeaturesService,
    private readonly embeddings: EmbeddingRepository,
  ) {}

  async structuralCandidateIds(profile: PreferenceProfile, limit: number): Promise<string[]> {
    const noteIds = [...profile.positiveNotes.keys()];
    const weights = noteIds.map((id) => profile.positiveNotes.get(id)!);
    const families = [...profile.families.keys()];
    const exclude = [...profile.excludeIds];
    if (noteIds.length === 0 && families.length === 0) return [];
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      WITH note_weights AS (
        SELECT * FROM unnest(${noteIds}::uuid[], ${weights}::float8[]) AS t(note_id, weight)
      ),
      note_scores AS (
        SELECT pn.perfume_id, SUM(nw.weight) AS score
        FROM perfume_notes pn JOIN note_weights nw ON nw.note_id = pn.note_id
        GROUP BY pn.perfume_id
      )
      SELECT p.id
      FROM perfumes p
      LEFT JOIN note_scores ns ON ns.perfume_id = p.id
      WHERE NOT (p.id = ANY(${exclude}::uuid[]))
      ORDER BY COALESCE(ns.score, 0)
             + CASE WHEN p.family = ANY(${families}::text[]) THEN 1
                    WHEN p.secondary_family = ANY(${families}::text[]) THEN 0.5 ELSE 0 END DESC,
               p.popularity_rank ASC NULLS LAST
      LIMIT ${limit}`;
    return rows.map((r) => r.id);
  }

  async retrieve(profile: PreferenceProfile, model: string): Promise<Candidate[]> {
    const exclude = [...profile.excludeIds];
    const [vectorHits, structuralIds] = await Promise.all([
      this.embeddings.searchSimilar(
        profile.queryVector,
        model,
        exclude,
        RANKING_CONFIG.vectorPoolSize,
      ),
      this.structuralCandidateIds(profile, RANKING_CONFIG.structuralPoolSize),
    ]);
    const ids = [...new Set([...vectorHits.map((h) => h.perfumeId), ...structuralIds])];
    const [factsMap, derivedMap, vectors] = await Promise.all([
      this.facts.loadMap(ids),
      this.features.loadDerived(ids),
      this.embeddings.getVectors(ids, model),
    ]);
    const similarity = new Map(vectorHits.map((h) => [h.perfumeId, h.similarity]));

    return ids.flatMap((id) => {
      const facts = factsMap.get(id);
      const derived = derivedMap.get(id);
      const vector = vectors.get(id);
      if (!facts || !derived || !vector) return [];
      return [
        {
          facts,
          derived,
          vector,
          similarity: similarity.get(id) ?? cosineSimilarity(profile.queryVector, vector),
        },
      ];
    });
  }
}
