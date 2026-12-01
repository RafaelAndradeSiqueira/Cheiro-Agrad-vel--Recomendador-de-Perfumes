import { RankingConfig } from '../../../../config/ranking.config';
import { clamp } from '../../../../common/utils/text';
import { POSITION_WEIGHTS } from '../../../catalog/perfume-facts';
import {
  Candidate,
  ComponentResult,
  PreferenceProfile,
  ScoreComponent,
} from '../../recommendation.types';

export class NoteOverlapScorer implements ScoreComponent {
  readonly key = 'notes' as const;
  constructor(private readonly config: RankingConfig) {}

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null {
    if (profile.positiveNotes.size === 0) return null;
    const matches = new Map<string, number>();
    for (const note of candidate.facts.notes) {
      const weight = profile.positiveNotes.get(note.noteId);
      if (!weight) continue;
      const contribution = weight * POSITION_WEIGHTS[note.position];
      matches.set(note.name, Math.max(matches.get(note.name) ?? 0, contribution));
    }
    const total = [...matches.values()].reduce((sum, v) => sum + v, 0);
    return {
      value: 1 - Math.exp(-total / this.config.notesSaturation[profile.mode]),
      detail: {
        matchedNotes: [...matches.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name),
      },
    };
  }
}

export class FamilyScorer implements ScoreComponent {
  readonly key = 'family' as const;

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null {
    if (profile.families.size === 0) return null;
    const primary = profile.families.get(candidate.facts.family) ?? 0;
    const secondary = candidate.facts.secondaryFamily
      ? 0.6 * (profile.families.get(candidate.facts.secondaryFamily) ?? 0)
      : 0;
    const matched =
      primary > 0 && primary >= secondary
        ? { matchedFamily: candidate.facts.family, matchedAs: 'primary' }
        : secondary > 0
          ? { matchedFamily: candidate.facts.secondaryFamily, matchedAs: 'secondary' }
          : { matchedFamily: null, matchedAs: null };
    return { value: clamp(Math.max(primary, secondary)), detail: matched };
  }
}

export class CharacterScorer implements ScoreComponent {
  readonly key = 'character' as const;

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null {
    if (profile.characters.size === 0) return null;
    const weights = [...profile.characters.values()].sort((a, b) => b - a);
    const achievable = weights
      .slice(0, Math.max(1, candidate.facts.characters.length))
      .reduce((s, w) => s + w, 0);
    const matched = candidate.facts.characters.filter((tag) => profile.characters.has(tag));
    const sum = matched.reduce((s, tag) => s + (profile.characters.get(tag) ?? 0), 0);
    return { value: clamp(sum / achievable), detail: { matchedCharacters: matched } };
  }
}

export class IntensityScorer implements ScoreComponent {
  readonly key = 'intensity' as const;
  constructor(private readonly config: RankingConfig) {}

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null {
    if (profile.desiredIntensity === null) return null;
    const distance = Math.abs(candidate.derived.intensityScore - profile.desiredIntensity);
    return {
      value: clamp(1 - distance / this.config.intensityTolerance),
      detail: {
        estimated: Number(candidate.derived.intensityScore.toFixed(3)),
        desired: Number(profile.desiredIntensity.toFixed(3)),
      },
    };
  }
}
