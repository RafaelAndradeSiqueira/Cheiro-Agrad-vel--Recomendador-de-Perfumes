import { ScoreKey } from '../../config/ranking.config';
import { IntensityLevel, Occasion, RecommendationMode } from '../../generated/prisma/enums';
import { PerfumeFacts } from '../catalog/perfume-facts';
import { PerfumeDerived } from '../features/features.service';
import { OccasionScore } from '../features/occasion.classifier';

export interface PreferencesInput {
  families: string[];
  likedNoteIds: string[];
  dislikedNoteIds: string[];
  styles: string[];
  intensity: IntensityLevel | null;
}

export interface RecommendationModifiers {
  boostCharacters?: string[];
  intensityDelta?: number;
  excludePerfumeIds?: string[];
}

export interface UserSignals {
  likedPerfumeIds: string[];
  dislikedPerfumeIds: string[];
  knownPerfumeIds: string[];
  savedDislikedNoteIds: string[];
}

export const EMPTY_SIGNALS: UserSignals = {
  likedPerfumeIds: [],
  dislikedPerfumeIds: [],
  knownPerfumeIds: [],
  savedDislikedNoteIds: [],
};

export interface PreferenceProfile {
  mode: RecommendationMode;
  queryVector: number[];
  positiveNotes: Map<string, number>;
  noteNames: Map<string, string>;
  families: Map<string, number>;
  characters: Map<string, number>;
  desiredIntensity: number | null;
  intensityWeightOverride: number | null;
  dislikedNotes: Set<string>;
  occasions: Occasion[];
  excludeIds: Set<string>;
  seedIds: string[];
  likedVectors: number[][];
  dislikedVectors: number[][];
  summary: string[];
  queryVectorSource: 'seed-centroid' | 'preference-embedding' | 'structural-centroid';
}

export interface Candidate {
  facts: PerfumeFacts;
  derived: PerfumeDerived;
  vector: number[];
  similarity: number;
}

export interface ComponentResult {
  value: number;
  detail?: Record<string, unknown>;
}

export interface ScoreComponent {
  readonly key: ScoreKey;
  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null;
}

export interface PenaltyComponent {
  readonly key: string;
  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null;
}

export interface ScoreBreakdown {
  components: Partial<
    Record<ScoreKey, { value: number; weight: number; detail?: Record<string, unknown> }>
  >;
  penalties: Record<string, { value: number; detail?: Record<string, unknown> }>;
}

export interface RankedCandidate {
  candidate: Candidate;
  finalScore: number;
  compatibility: number;
  breakdown: ScoreBreakdown;
  occasionFit: { combined: number; perOccasion: Partial<Record<Occasion, OccasionScore>> };
}
