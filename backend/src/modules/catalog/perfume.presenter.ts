import { GenderHint, IntensityLevel, NotePosition } from '../../generated/prisma/enums';
import {
  CHARACTER_LABELS,
  CONCENTRATION_LABELS,
  FAMILY_LABELS,
  INTENSITY_LABELS,
  label,
} from './i18n/labels.pt-BR';
import { PerfumeFacts } from './perfume-facts';

export const SCENTO_ATTRIBUTION = 'Scento — https://www.scento.com/perfume-database (CC BY 4.0)';

export interface NoteView {
  id: string;
  name: string;
  label: string;
  materialFamily: string | null;
}

export interface PerfumeCardView {
  id: string;
  sourceId: string;
  name: string;
  house: string;
  houseType: string | null;
  family: { key: string; label: string };
  secondaryFamily: { key: string; label: string } | null;
  characters: { key: string; label: string }[];
  notes: { top: NoteView[]; heart: NoteView[]; base: NoteView[]; unspecified: NoteView[] };
  concentration: { key: string; label: string } | null;
  seasons: string[];
  timesOfDay: string[];
  description: string;
  descriptionLanguage: 'en';
  imageUrl: string | null;
  sourceUrl: string;
  gender: { hint: GenderHint; label: string; source: 'name' } | null;
  intensity: { level: IntensityLevel; label: string; score: number; estimated: true } | null;
  attribution: string;
}

const GENDER_LABELS: Record<GenderHint, string> = {
  MASCULINE: 'Masculino (indicado pelo nome)',
  FEMININE: 'Feminino (indicado pelo nome)',
};

export function toNoteView(note: {
  noteId?: string;
  id?: string;
  name: string;
  labelPt: string | null;
  materialFamily: string | null;
}): NoteView {
  return {
    id: (note.noteId ?? note.id)!,
    name: note.name,
    label: note.labelPt ?? note.name,
    materialFamily: note.materialFamily,
  };
}

export function toPerfumeCard(
  facts: PerfumeFacts,
  intensity?: { level: IntensityLevel; score: number } | null,
): PerfumeCardView {
  const byPosition = (position: NotePosition) =>
    facts.notes.filter((n) => n.position === position).map((n) => toNoteView(n));
  return {
    id: facts.id,
    sourceId: facts.sourceId,
    name: facts.name,
    house: facts.houseName,
    houseType: facts.houseType,
    family: { key: facts.family, label: label(FAMILY_LABELS, facts.family) },
    secondaryFamily: facts.secondaryFamily
      ? { key: facts.secondaryFamily, label: label(FAMILY_LABELS, facts.secondaryFamily) }
      : null,
    characters: facts.characters.map((key) => ({ key, label: label(CHARACTER_LABELS, key) })),
    notes: {
      top: byPosition(NotePosition.TOP),
      heart: byPosition(NotePosition.HEART),
      base: byPosition(NotePosition.BASE),
      unspecified: byPosition(NotePosition.UNSPECIFIED),
    },
    concentration: facts.concentration
      ? { key: facts.concentration, label: label(CONCENTRATION_LABELS, facts.concentration) }
      : null,
    seasons: facts.seasons,
    timesOfDay: facts.timesOfDay,
    description: facts.description,
    descriptionLanguage: 'en',
    imageUrl: facts.imageUrl,
    sourceUrl: facts.sourceUrl,
    gender: facts.genderHint
      ? { hint: facts.genderHint, label: GENDER_LABELS[facts.genderHint], source: 'name' }
      : null,
    intensity: intensity
      ? {
          level: intensity.level,
          label: INTENSITY_LABELS[intensity.level],
          score: Number(intensity.score.toFixed(2)),
          estimated: true,
        }
      : null,
    attribution: SCENTO_ATTRIBUTION,
  };
}
