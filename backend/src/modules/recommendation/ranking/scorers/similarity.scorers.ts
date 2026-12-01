import { RankingConfig } from '../../../../config/ranking.config';
import { clamp } from '../../../../common/utils/text';
import { cosineSimilarity } from '../../../../common/utils/vector';
import {
  Candidate,
  ComponentResult,
  PreferenceProfile,
  ScoreComponent,
} from '../../recommendation.types';

const rescale = (value: number, floor: number, ceiling: number) =>
  clamp((value - floor) / (ceiling - floor));

export class VectorSimilarityScorer implements ScoreComponent {
  readonly key = 'vector' as const;
  constructor(private readonly config: RankingConfig) {}

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult {
    const range = this.config.vectorRange[profile.mode];
    return {
      value: rescale(candidate.similarity, range.floor, range.ceiling),
      detail: { cosine: Number(candidate.similarity.toFixed(4)) },
    };
  }
}

export class FeedbackAffinityScorer implements ScoreComponent {
  readonly key = 'feedback' as const;
  constructor(private readonly config: RankingConfig) {}

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null {
    if (profile.likedVectors.length === 0) return null;
    const best = Math.max(
      ...profile.likedVectors.map((v) => cosineSimilarity(v, candidate.vector)),
    );
    const range = this.config.feedback.likedRange;
    return {
      value: rescale(best, range.floor, range.ceiling),
      detail: { maxCosineToLiked: Number(best.toFixed(4)) },
    };
  }
}
