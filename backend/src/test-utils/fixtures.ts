import {
  IntensityLevel,
  NotePosition,
  Occasion,
  RecommendationMode,
} from '../generated/prisma/enums';
import { PerfumeFacts } from '../modules/catalog/perfume-facts';
import { PerfumeDerived } from '../modules/features/features.service';
import { OccasionScores } from '../modules/features/occasion.classifier';
import { Candidate, PreferenceProfile } from '../modules/recommendation/recommendation.types';

let counter = 0;

export function makeFacts(
  overrides: Partial<PerfumeFacts> & { noteSpecs?: [string, NotePosition, string?][] } = {},
): PerfumeFacts {
  counter++;
  const { noteSpecs = [['Bergamot', NotePosition.TOP, 'Citrus']], ...rest } = overrides;
  return {
    id: `p-${counter}`,
    sourceId: `src-${counter}`,
    name: `Teste ${counter}`,
    houseId: `h-${counter}`,
    houseName: 'Casa Teste',
    houseType: 'designer',
    family: 'Sunlit Citrus',
    secondaryFamily: null,
    characters: ['fresh', 'citrusy'],
    seasons: ['spring', 'summer'],
    timesOfDay: ['day'],
    concentration: 'eau-de-toilette',
    description: 'Descrição de teste.',
    popularityRank: null,
    sourceUrl: 'https://example.com',
    imageUrl: null,
    genderHint: null,
    notes: noteSpecs.map(([name, position, materialFamily], index) => ({
      noteId: `n-${name}`,
      name,
      labelPt: null,
      materialFamily: materialFamily ?? null,
      position,
      sortOrder: index,
    })),
    ...rest,
  };
}

export function occasionScores(
  values: Partial<Record<Occasion, number>>,
  fallback = 0.5,
): OccasionScores {
  const all = Object.values(Occasion) as Occasion[];
  return Object.fromEntries(
    all.map((o) => [o, { score: values[o] ?? fallback, reasons: { positive: [], negative: [] } }]),
  ) as unknown as OccasionScores;
}

export function makeDerived(overrides: Partial<PerfumeDerived> = {}): PerfumeDerived {
  return {
    intensityScore: 0.55,
    intensityLevel: IntensityLevel.MODERATE,
    intensitySource: 'concentration+character',
    occasions: occasionScores({}),
    ...overrides,
  };
}

export function makeCandidate(
  facts: PerfumeFacts,
  options: { similarity?: number; vector?: number[]; derived?: Partial<PerfumeDerived> } = {},
): Candidate {
  return {
    facts,
    derived: makeDerived(options.derived),
    vector: options.vector ?? [1, 0, 0],
    similarity: options.similarity ?? 0.75,
  };
}

export function makeProfile(overrides: Partial<PreferenceProfile> = {}): PreferenceProfile {
  return {
    mode: RecommendationMode.FAVORITES,
    queryVector: [1, 0, 0],
    positiveNotes: new Map(),
    noteNames: new Map(),
    families: new Map(),
    characters: new Map(),
    desiredIntensity: null,
    intensityWeightOverride: null,
    dislikedNotes: new Set(),
    occasions: [Occasion.WORK],
    excludeIds: new Set(),
    seedIds: [],
    likedVectors: [],
    dislikedVectors: [],
    summary: [],
    queryVectorSource: 'seed-centroid',
    ...overrides,
  };
}
