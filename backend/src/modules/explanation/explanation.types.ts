import { Occasion, RecommendationMode, RecommendationStatus } from '../../generated/prisma/enums';

export interface ExplanationCandidate {
  perfumeId: string;
  name: string;
  house: string;
  family: string;
  secondaryFamily: string | null;
  characters: string[];
  notes: { top: string[]; heart: string[]; base: string[]; other: string[] };
  noteLabels: Record<string, string>;
  intensity: string | null;
  compatibility: number;
  matchedNotes: string[];
  matchedCharacters: string[];
  familyMatch: number | null;
  matchedFamily: { label: string; as: 'primary' | 'secondary' } | null;
  vectorMatch: number | null;
  dislikedNotesPresent: string[];
  occasions: {
    occasion: Occasion;
    label: string;
    fit: number;
    positive: string[];
    negative: string[];
  }[];
}

export interface ExplanationInput {
  mode: RecommendationMode;
  status: RecommendationStatus;
  profileSummary: string[];
  occasions: { key: Occasion; label: string }[];
  candidates: ExplanationCandidate[];
}

export interface ItemExplanation {
  reason: string;
  occasionNote: string;
  highlightedNotes: string[];
}

export interface ExplanationResult {
  summary: string;
  items: Map<string, ItemExplanation>;
  source: 'LLM' | 'TEMPLATE' | 'NONE';
  model: string | null;
}
