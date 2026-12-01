import { OCCASION_MODEL } from '../../config/occasion.config';
import { Occasion } from '../../generated/prisma/enums';
import { describeFeature } from './feature-labels';
import { FeatureVector } from './feature-extractor';

export interface OccasionReasons {
  positive: string[];
  negative: string[];
}

export interface OccasionScore {
  score: number;
  reasons: OccasionReasons;
}

export type OccasionScores = Record<Occasion, OccasionScore>;

const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));
const MIN_CONTRIBUTION = 0.15;

export function classifyOccasions(features: FeatureVector): OccasionScores {
  const result = {} as OccasionScores;
  for (const [occasion, profile] of Object.entries(OCCASION_MODEL.profiles) as [
    Occasion,
    (typeof OCCASION_MODEL.profiles)[Occasion],
  ][]) {
    const contributions = Object.entries(profile.weights)
      .map(([feature, weight]) => ({ feature, value: weight * (features[feature] ?? 0) }))
      .filter((c) => c.value !== 0);
    const total = profile.bias + contributions.reduce((sum, c) => sum + c.value, 0);

    const top = (sign: 1 | -1) =>
      contributions
        .filter((c) => c.value * sign >= MIN_CONTRIBUTION)
        .sort((a, b) => b.value * sign - a.value * sign)
        .slice(0, 3)
        .map((c) => describeFeature(c.feature));

    result[occasion] = {
      score: Number(sigmoid(total).toFixed(4)),
      reasons: { positive: top(1), negative: top(-1) },
    };
  }
  return result;
}

export function combinedOccasionFit(
  scores: Partial<OccasionScores>,
  occasions: readonly Occasion[],
): number {
  if (occasions.length === 0) return 0.5;
  const values = occasions.map((occasion) => scores[occasion]?.score ?? 0);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return 0.7 * mean + 0.3 * Math.min(...values);
}
