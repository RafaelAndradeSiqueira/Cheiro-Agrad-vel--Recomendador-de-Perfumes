import {
  FeedbackType,
  Occasion,
  RecommendationMode,
  RecommendationStatus,
} from '../../generated/prisma/enums';
import { OCCASION_LABELS, OCCASION_SHORT_LABELS } from '../catalog/i18n/labels.pt-BR';
import { PerfumeFacts } from '../catalog/perfume-facts';
import { PerfumeCardView, toPerfumeCard } from '../catalog/perfume.presenter';
import { PerfumeDerived } from '../features/features.service';
import { RecommendationRecord, StoredInput } from './recommendation.repository';

export interface RecommendationItemView {
  id: string;
  rank: number;
  compatibility: number;
  finalScore: number;
  perfume: PerfumeCardView;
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
  scoreBreakdown: unknown;
  feedback: FeedbackType[];
}

export interface RecommendationView {
  id: string;
  mode: RecommendationMode;
  status: RecommendationStatus;
  statusMessage: string | null;
  summary: string | null;
  occasions: { key: Occasion; label: string; shortLabel: string }[];
  input: StoredInput;
  parentRequestId: string | null;
  refinement: string | null;
  explanationSource: string;
  llmModel: string | null;
  versions: { ranking: string; classifier: string; embeddingModel: string };
  createdAt: Date;
  items: RecommendationItemView[];
}

interface StoredOccasionFit {
  combined: number;
  perOccasion: Partial<
    Record<Occasion, { score: number; reasons: { positive: string[]; negative: string[] } }>
  >;
}

export function toRecommendationView(
  record: RecommendationRecord,
  facts: Map<string, PerfumeFacts>,
  derived: Map<string, PerfumeDerived>,
): RecommendationView {
  return {
    id: record.id,
    mode: record.mode,
    status: record.status,
    statusMessage:
      record.status === RecommendationStatus.INSUFFICIENT
        ? 'Não encontramos perfumes suficientes com relevância para este perfil e ocasião. Os resultados abaixo (se houver) são os únicos que passaram no critério mínimo.'
        : null,
    summary: record.summary,
    occasions: record.occasions.map((key) => ({
      key,
      label: OCCASION_LABELS[key],
      shortLabel: OCCASION_SHORT_LABELS[key],
    })),
    input: record.input as unknown as StoredInput,
    parentRequestId: record.parentRequestId,
    refinement: record.refinement,
    explanationSource: record.explanationSource,
    llmModel: record.llmModel,
    versions: {
      ranking: record.rankingVersion,
      classifier: record.classifierVersion,
      embeddingModel: record.embeddingModel,
    },
    createdAt: record.createdAt,
    items: record.items.flatMap((item) => {
      const perfumeFacts = facts.get(item.perfumeId);
      if (!perfumeFacts) return [];
      const perfumeDerived = derived.get(item.perfumeId);
      const fit = item.occasionFit as unknown as StoredOccasionFit;
      const breakdown = item.scoreBreakdown as {
        components?: { notes?: { detail?: { matchedNotes?: string[] } } };
      };
      const labelOf = new Map(perfumeFacts.notes.map((n) => [n.name, n.labelPt ?? n.name]));
      return [
        {
          id: item.id,
          rank: item.rank,
          compatibility: item.compatibility,
          finalScore: item.finalScore,
          perfume: toPerfumeCard(
            perfumeFacts,
            perfumeDerived
              ? { level: perfumeDerived.intensityLevel, score: perfumeDerived.intensityScore }
              : null,
          ),
          reason: item.reason,
          occasionNote: item.occasionNote,
          highlightedNotes: item.highlightedNotes.map((name) => ({
            name,
            label: labelOf.get(name) ?? name,
          })),
          occasionFit: record.occasions.map((occasion) => ({
            occasion,
            label: OCCASION_SHORT_LABELS[occasion],
            score: Math.round((fit.perOccasion?.[occasion]?.score ?? 0) * 100),
            positive: fit.perOccasion?.[occasion]?.reasons.positive ?? [],
            negative: fit.perOccasion?.[occasion]?.reasons.negative ?? [],
          })),
          matchedNotes: (breakdown.components?.notes?.detail?.matchedNotes ?? []).map(
            (n) => labelOf.get(n) ?? n,
          ),
          scoreBreakdown: item.scoreBreakdown,
          feedback: item.feedback.map((f) => f.type),
        },
      ];
    }),
  };
}
