export type Occasion =
  'WORK' | 'GYM' | 'DAILY' | 'DATE' | 'PARTY' | 'FORMAL' | 'OUTDOOR' | 'CASUAL' | 'SPECIAL';
export type IntensityLevel = 'SOFT' | 'MODERATE' | 'INTENSE';
export type RecommendationMode = 'FAVORITES' | 'PREFERENCES';
export type FeedbackType = 'LIKE' | 'DISLIKE' | 'ALREADY_KNOWN';
export type RefinementType =
  'MORE_LIKE_THIS' | 'MORE_SWEET' | 'MORE_FRESH' | 'MORE_INTENSE' | 'OTHER_OCCASION';

export interface KeyLabel<K extends string = string> {
  key: K;
  label: string;
}

export interface User {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: User;
}

export interface CatalogMeta {
  totalPerfumes: number;
  families: (KeyLabel & { count: number })[];
  characters: KeyLabel[];
  styles: KeyLabel[];
  occasions: (KeyLabel<Occasion> & { shortLabel: string })[];
  intensityLevels: KeyLabel<IntensityLevel>[];
  attribution: string;
}

export interface PerfumeSearchItem {
  id: string;
  name: string;
  house: string;
  family: KeyLabel;
}

export interface NoteItem {
  id: string;
  name: string;
  label: string;
  materialFamily: string | null;
}

export interface PerfumeCard {
  id: string;
  sourceId: string;
  name: string;
  house: string;
  houseType: string | null;
  family: KeyLabel;
  secondaryFamily: KeyLabel | null;
  characters: KeyLabel[];
  notes: { top: NoteItem[]; heart: NoteItem[]; base: NoteItem[]; unspecified: NoteItem[] };
  concentration: KeyLabel | null;
  description: string;
  imageUrl: string | null;
  sourceUrl: string;
  gender: { hint: 'MASCULINE' | 'FEMININE'; label: string; source: 'name' } | null;
  intensity: { level: IntensityLevel; label: string; score: number; estimated: true } | null;
  attribution: string;
}

export interface ScoreBreakdown {
  components: Partial<
    Record<string, { value: number; weight: number; detail?: Record<string, unknown> }>
  >;
  penalties: Record<string, { value: number; detail?: Record<string, unknown> }>;
}

export interface RecommendationItem {
  id: string;
  rank: number;
  compatibility: number;
  finalScore: number;
  perfume: PerfumeCard;
  reason: string;
  occasionNote: string | null;
  highlightedNotes: { name: string; label: string }[];
  occasionFit: {
    occasion: Occasion;
    label: string;
    score: number;
    positive: string[];
    negative: string[];
  }[];
  matchedNotes: string[];
  scoreBreakdown: ScoreBreakdown;
  feedback: FeedbackType[];
}

export interface Recommendation {
  id: string;
  mode: RecommendationMode;
  status: 'OK' | 'INSUFFICIENT';
  statusMessage: string | null;
  summary: string | null;
  occasions: (KeyLabel<Occasion> & { shortLabel: string })[];
  parentRequestId: string | null;
  refinement: RefinementType | null;
  explanationSource: 'LLM' | 'TEMPLATE' | 'NONE';
  llmModel: string | null;
  createdAt: string;
  items: RecommendationItem[];
}

export interface HistoryPage {
  page: number;
  pageSize: number;
  total: number;
  items: {
    id: string;
    mode: RecommendationMode;
    status: 'OK' | 'INSUFFICIENT';
    occasions: Occasion[];
    summary: string | null;
    refinement: RefinementType | null;
    parentRequestId: string | null;
    createdAt: string;
    itemCount: number;
    topPerfumes: {
      id: string;
      name: string;
      house: string;
      family: string;
      compatibility: number;
    }[];
  }[];
}

export interface Profile {
  user: User & { createdAt: string };
  preferences: {
    favoriteFamilies: KeyLabel[];
    likedNotes: NoteItem[];
    dislikedNotes: NoteItem[];
    preferredStyles: string[];
    intensity: IntensityLevel | null;
    preferredOccasions: Occasion[];
    updatedAt: string | null;
  };
}

export interface FavoritePerfume extends PerfumeSearchItem {
  addedAt: string;
}

export interface PreferencesInput {
  families: string[];
  likedNoteIds: string[];
  dislikedNoteIds: string[];
  styles: string[];
  intensity?: IntensityLevel;
}

export type CreateRecommendationInput =
  | { mode: 'FAVORITES'; favoritePerfumeIds: string[]; occasions: Occasion[] }
  | { mode: 'PREFERENCES'; preferences: PreferencesInput; occasions: Occasion[] };
