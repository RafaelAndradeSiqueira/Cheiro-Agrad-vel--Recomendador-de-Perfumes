import { RankingConfig } from '../../../../config/ranking.config';
import { cosineSimilarity } from '../../../../common/utils/vector';
import { NotePosition } from '../../../../generated/prisma/enums';
import { combinedOccasionFit } from '../../../features/occasion.classifier';
import {
  Candidate,
  ComponentResult,
  PenaltyComponent,
  PreferenceProfile,
} from '../../recommendation.types';

export class DislikedNotesPenalty implements PenaltyComponent {
  readonly key = 'dislikedNotes';
  constructor(private readonly config: RankingConfig) {}

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null {
    if (profile.dislikedNotes.size === 0) return null;
    const { dislikedNoteHeartBase, dislikedNoteTopOther, dislikedNoteCap } = this.config.penalties;
    const found = new Map<string, number>();
    for (const note of candidate.facts.notes) {
      if (!profile.dislikedNotes.has(note.noteId)) continue;
      const strong = note.position === NotePosition.HEART || note.position === NotePosition.BASE;
      const value = strong ? dislikedNoteHeartBase : dislikedNoteTopOther;
      found.set(note.name, Math.max(found.get(note.name) ?? 0, value));
    }
    if (found.size === 0) return null;
    const total = Math.min(
      dislikedNoteCap,
      [...found.values()].reduce((s, v) => s + v, 0),
    );
    return { value: total, detail: { notes: [...found.keys()] } };
  }
}

export class OccasionFloorPenalty implements PenaltyComponent {
  readonly key = 'occasionMismatch';
  constructor(private readonly config: RankingConfig) {}

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null {
    const fit = combinedOccasionFit(candidate.derived.occasions, profile.occasions);
    const { occasionFloor, occasionFloorFactor } = this.config.penalties;
    if (fit >= occasionFloor) return null;
    return {
      value: (occasionFloor - fit) * occasionFloorFactor,
      detail: { occasionFit: Number(fit.toFixed(3)) },
    };
  }
}

export class DislikedSimilarityPenalty implements PenaltyComponent {
  readonly key = 'similarToDisliked';
  constructor(private readonly config: RankingConfig) {}

  compute(candidate: Candidate, profile: PreferenceProfile): ComponentResult | null {
    if (profile.dislikedVectors.length === 0) return null;
    const best = Math.max(
      ...profile.dislikedVectors.map((v) => cosineSimilarity(v, candidate.vector)),
    );
    const { dislikedSimilarityThreshold, dislikedSimilarityPenalty } = this.config.penalties;
    if (best < dislikedSimilarityThreshold) return null;
    return {
      value: dislikedSimilarityPenalty,
      detail: { maxCosineToDisliked: Number(best.toFixed(4)) },
    };
  }
}
