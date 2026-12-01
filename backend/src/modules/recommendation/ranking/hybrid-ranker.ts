import { RankingConfig, ScoreKey } from '../../../config/ranking.config';
import { clamp } from '../../../common/utils/text';
import { Occasion } from '../../../generated/prisma/enums';
import { combinedOccasionFit } from '../../features/occasion.classifier';
import {
  Candidate,
  PenaltyComponent,
  PreferenceProfile,
  RankedCandidate,
  ScoreBreakdown,
  ScoreComponent,
} from '../recommendation.types';
import {
  DislikedNotesPenalty,
  DislikedSimilarityPenalty,
  OccasionFloorPenalty,
} from './scorers/penalties';
import {
  CharacterScorer,
  FamilyScorer,
  IntensityScorer,
  NoteOverlapScorer,
} from './scorers/olfactory.scorers';
import { OccasionScorer } from './scorers/occasion.scorer';
import { FeedbackAffinityScorer, VectorSimilarityScorer } from './scorers/similarity.scorers';

export class HybridRanker {
  private readonly scorers: ScoreComponent[];
  private readonly penalties: PenaltyComponent[];

  constructor(private readonly config: RankingConfig) {
    this.scorers = [
      new VectorSimilarityScorer(config),
      new NoteOverlapScorer(config),
      new FamilyScorer(),
      new CharacterScorer(),
      new OccasionScorer(),
      new IntensityScorer(config),
      new FeedbackAffinityScorer(config),
    ];
    this.penalties = [
      new DislikedNotesPenalty(config),
      new OccasionFloorPenalty(config),
      new DislikedSimilarityPenalty(config),
    ];
  }

  rank(candidates: readonly Candidate[], profile: PreferenceProfile): RankedCandidate[] {
    const weights: Record<ScoreKey, number> = { ...this.config.weights[profile.mode] };
    if (profile.intensityWeightOverride !== null)
      weights.intensity = profile.intensityWeightOverride;

    return candidates
      .map((candidate) => this.score(candidate, profile, weights))
      .sort((a, b) => b.finalScore - a.finalScore);
  }

  private score(
    candidate: Candidate,
    profile: PreferenceProfile,
    weights: Record<ScoreKey, number>,
  ): RankedCandidate {
    const breakdown: ScoreBreakdown = { components: {}, penalties: {} };
    let weighted = 0;
    let totalWeight = 0;
    for (const scorer of this.scorers) {
      const weight = weights[scorer.key];
      if (!weight) continue;
      const result = scorer.compute(candidate, profile);
      if (!result) continue;
      weighted += weight * result.value;
      totalWeight += weight;
      breakdown.components[scorer.key] = {
        value: round(result.value),
        weight,
        detail: result.detail,
      };
    }

    let penaltyTotal = 0;
    for (const penalty of this.penalties) {
      const result = penalty.compute(candidate, profile);
      if (!result) continue;
      penaltyTotal += result.value;
      breakdown.penalties[penalty.key] = { value: round(result.value), detail: result.detail };
    }

    const finalScore = round(clamp((totalWeight > 0 ? weighted / totalWeight : 0) - penaltyTotal));
    const perOccasion = Object.fromEntries(
      profile.occasions.map((o) => [o, candidate.derived.occasions[o]]),
    ) as Partial<Record<Occasion, (typeof candidate.derived.occasions)[Occasion]>>;

    return {
      candidate,
      finalScore,
      compatibility: Math.round(finalScore * 100),
      breakdown,
      occasionFit: {
        combined: round(combinedOccasionFit(candidate.derived.occasions, profile.occasions)),
        perOccasion,
      },
    };
  }
}

const round = (value: number) => Number(value.toFixed(4));
