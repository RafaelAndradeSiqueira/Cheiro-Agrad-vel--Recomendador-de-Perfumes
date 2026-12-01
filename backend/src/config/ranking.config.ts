import { z } from 'zod';

const weightsSchema = z.object({
  vector: z.number().min(0),
  notes: z.number().min(0),
  family: z.number().min(0),
  character: z.number().min(0),
  occasion: z.number().min(0),
  intensity: z.number().min(0),
  feedback: z.number().min(0),
});
export type ScoreKey = keyof z.infer<typeof weightsSchema>;

const rangeSchema = z
  .object({ floor: z.number(), ceiling: z.number() })
  .refine((r) => r.ceiling > r.floor);

const rankingConfigSchema = z.object({
  version: z.string(),
  vectorPoolSize: z.number().int().positive(),
  structuralPoolSize: z.number().int().positive(),
  resultSize: z.number().int().positive(),
  minFinalScore: z.number().min(0).max(1),
  minResults: z.number().int().positive(),
  weights: z.object({ FAVORITES: weightsSchema, PREFERENCES: weightsSchema }),
  vectorRange: z.object({ FAVORITES: rangeSchema, PREFERENCES: rangeSchema }),
  notesSaturation: z.object({
    FAVORITES: z.number().positive(),
    PREFERENCES: z.number().positive(),
  }),
  intensityTolerance: z.number().positive(),
  penalties: z.object({
    dislikedNoteHeartBase: z.number().min(0),
    dislikedNoteTopOther: z.number().min(0),
    dislikedNoteCap: z.number().min(0),
    occasionFloor: z.number().min(0).max(1),
    occasionFloorFactor: z.number().min(0),
    dislikedSimilarityThreshold: z.number().min(0).max(1),
    dislikedSimilarityPenalty: z.number().min(0),
  }),
  diversity: z.object({
    lambda: z.number().min(0).max(1),
    redundancyRange: rangeSchema,
    maxPerHouse: z.number().int().positive(),
    maxPerFlankerGroup: z.number().int().positive(),
    maxPerFamily: z.number().int().positive(),
    maxScoreGap: z.number().min(0).max(1),
  }),
  feedback: z.object({ queryBlend: z.number().min(0).max(1), likedRange: rangeSchema }),
  modifiers: z.object({
    intensityStep: z.number().positive(),
    intensityBoostWeight: z.number().min(0),
  }),
});
export type RankingConfig = z.infer<typeof rankingConfigSchema>;

export const RANKING_CONFIG: RankingConfig = rankingConfigSchema.parse({
  version: 'ranking-v2',
  vectorPoolSize: 200,
  structuralPoolSize: 80,
  resultSize: 6,
  minFinalScore: 0.55,
  minResults: 3,
  weights: {
    FAVORITES: {
      vector: 0.3,
      notes: 0.2,
      family: 0.1,
      character: 0.1,
      occasion: 0.25,
      intensity: 0.05,
      feedback: 0.05,
    },
    PREFERENCES: {
      vector: 0.2,
      notes: 0.2,
      family: 0.15,
      character: 0.15,
      occasion: 0.25,
      intensity: 0.05,
      feedback: 0.05,
    },
  },
  vectorRange: {
    FAVORITES: { floor: 0.62, ceiling: 0.88 },
    PREFERENCES: { floor: 0.42, ceiling: 0.64 },
  },
  notesSaturation: { FAVORITES: 2.2, PREFERENCES: 1.0 },
  intensityTolerance: 0.35,
  penalties: {
    dislikedNoteHeartBase: 0.12,
    dislikedNoteTopOther: 0.06,
    dislikedNoteCap: 0.4,
    occasionFloor: 0.25,
    occasionFloorFactor: 0.8,
    dislikedSimilarityThreshold: 0.9,
    dislikedSimilarityPenalty: 0.15,
  },
  diversity: {
    lambda: 0.85,
    redundancyRange: { floor: 0.8, ceiling: 1 },
    maxPerHouse: 2,
    maxPerFlankerGroup: 1,
    maxPerFamily: 4,
    maxScoreGap: 0.2,
  },
  feedback: { queryBlend: 0.2, likedRange: { floor: 0.45, ceiling: 0.9 } },
  modifiers: { intensityStep: 0.2, intensityBoostWeight: 0.15 },
});
