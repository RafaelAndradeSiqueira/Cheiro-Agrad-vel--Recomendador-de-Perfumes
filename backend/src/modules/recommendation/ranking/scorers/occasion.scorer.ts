import { combinedOccasionFit } from '../../../features/occasion.classifier';
import {
  Candidate,
  ComponentResult,
  PreferenceProfile,
  ScoreComponent,
} from '../../recommendation.types';

export class OccasionScorer implements ScoreComponent {
  readonly key = 'occasion' as const;

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult {
    const fit = combinedOccasionFit(candidate.derived.occasions, profile.occasions);
    return {
      value: fit,
      detail: Object.fromEntries(
        profile.occasions.map((o) => [
          o,
          Number((candidate.derived.occasions[o]?.score ?? 0).toFixed(3)),
        ]),
      ),
    };
  }
}
