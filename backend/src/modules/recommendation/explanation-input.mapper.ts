import { NotePosition } from '../../generated/prisma/enums';
import {
  CHARACTER_LABELS,
  FAMILY_LABELS,
  INTENSITY_LABELS,
  OCCASION_LABELS,
  label,
} from '../catalog/i18n/labels.pt-BR';
import { ExplanationInput } from '../explanation/explanation.types';
import { EngineResult } from './recommendation.engine';

const asStrings = (value: unknown): string[] => (Array.isArray(value) ? (value as string[]) : []);

export function toExplanationInput(result: EngineResult): ExplanationInput {
  const { profile } = result;
  return {
    mode: profile.mode,
    status: result.status,
    profileSummary: profile.summary,
    occasions: profile.occasions.map((key) => ({ key, label: OCCASION_LABELS[key] })),
    candidates: result.selected.map((ranked) => {
      const { facts, derived } = ranked.candidate;
      const notesAt = (position: NotePosition) =>
        facts.notes.filter((n) => n.position === position).map((n) => n.name);
      const components = ranked.breakdown.components;
      return {
        perfumeId: facts.id,
        name: facts.name,
        house: facts.houseName,
        family: label(FAMILY_LABELS, facts.family),
        secondaryFamily: facts.secondaryFamily ? label(FAMILY_LABELS, facts.secondaryFamily) : null,
        characters: facts.characters.map((c) => label(CHARACTER_LABELS, c)),
        notes: {
          top: notesAt(NotePosition.TOP),
          heart: notesAt(NotePosition.HEART),
          base: notesAt(NotePosition.BASE),
          other: notesAt(NotePosition.UNSPECIFIED),
        },
        noteLabels: Object.fromEntries(
          facts.notes.filter((n) => n.labelPt).map((n) => [n.name, n.labelPt!]),
        ),
        intensity: INTENSITY_LABELS[derived.intensityLevel],
        compatibility: ranked.compatibility,
        matchedNotes: asStrings(components.notes?.detail?.matchedNotes),
        matchedCharacters: asStrings(components.character?.detail?.matchedCharacters).map((c) =>
          label(CHARACTER_LABELS, c),
        ),
        familyMatch: components.family?.value ?? null,
        matchedFamily:
          typeof components.family?.detail?.matchedFamily === 'string'
            ? {
                label: label(FAMILY_LABELS, components.family.detail.matchedFamily),
                as: components.family.detail.matchedAs === 'secondary' ? 'secondary' : 'primary',
              }
            : null,
        vectorMatch: components.vector?.value ?? null,
        dislikedNotesPresent: asStrings(ranked.breakdown.penalties.dislikedNotes?.detail?.notes),
        occasions: profile.occasions.map((occasion) => ({
          occasion,
          label: OCCASION_LABELS[occasion],
          fit: derived.occasions[occasion]?.score ?? 0,
          positive: derived.occasions[occasion]?.reasons.positive ?? [],
          negative: derived.occasions[occasion]?.reasons.negative ?? [],
        })),
      };
    }),
  };
}
