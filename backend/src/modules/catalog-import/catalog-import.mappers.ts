import { normalizeText, sha256, stableStringify } from '../../common/utils/text';
import { NotePosition } from '../../generated/prisma/enums';
import notesPtBr from '../catalog/i18n/notes.pt-BR.json';
import { GenderHintResult } from './gender-hint';
import { ScentoHouse, ScentoMaterial, ScentoPerfume } from './scento.schema';

export const IMPORT_NORMALIZER_VERSION = 'scento-normalizer-v2';

const NOTE_LABELS_PT = notesPtBr as Record<string, string>;

export interface NoteRow {
  noteId: string;
  position: NotePosition;
  sortOrder: number;
}

export function hasChanges<T extends object>(current: T, next: Partial<T>): boolean {
  const currentValues = Object.fromEntries(
    Object.keys(next).map((key) => [key, (current as Record<string, unknown>)[key]]),
  );
  return stableStringify(currentValues) !== stableStringify(next);
}

export function withHousesReferencedByPerfumes(
  houses: ScentoHouse[],
  perfumes: ScentoPerfume[],
): ScentoHouse[] {
  const bySourceId = new Map(houses.map((house) => [house.id, house]));
  for (const perfume of perfumes) {
    if (bySourceId.has(perfume.house_id)) continue;
    bySourceId.set(perfume.house_id, {
      id: perfume.house_id,
      name: perfume.house,
      country: null,
      founded: null,
      type: null,
      portrait: null,
      url: null,
    });
  }
  return [...bySourceId.values()];
}

export function toHouseData(house: ScentoHouse) {
  return {
    name: house.name,
    country: house.country,
    founded: house.founded,
    type: house.type,
    portrait: house.portrait,
    sourceUrl: house.url,
  };
}

export function toNoteData(material: ScentoMaterial) {
  const labelPt = NOTE_LABELS_PT[material.id] ?? null;
  return {
    name: material.name,
    labelPt,
    aliases: material.aliases,
    materialFamily: material.material_family,
    origin: material.origin,
    smell: material.smell,
    sourceUrl: material.url,
    searchText: normalizeText([material.name, ...material.aliases, labelPt ?? ''].join(' ')),
  };
}

export function perfumeContentHash(perfume: ScentoPerfume): string {
  return sha256(`${IMPORT_NORMALIZER_VERSION}|${stableStringify(perfume)}`);
}

export function toPerfumeData(
  perfume: ScentoPerfume,
  houseId: string,
  gender: GenderHintResult,
  contentHash: string,
) {
  return {
    name: perfume.name,
    houseId,
    year: perfume.year,
    perfumers: perfume.perfumers,
    concentration: perfume.concentration,
    family: perfume.family,
    secondaryFamily: perfume.secondary_family,
    characters: perfume.character,
    seasons: perfume.seasons,
    timesOfDay: perfume.times_of_day,
    description: perfume.description,
    popularityRank: perfume.popularity_rank,
    sourceUrl: perfume.url,
    genderHint: gender.hint,
    genderSource: gender.hint ? `name:${gender.matchedTerm}` : null,
    searchText: normalizeText(`${perfume.name} ${perfume.house}`),
    contentHash,
  };
}

export function buildNoteRows(
  perfume: ScentoPerfume,
  noteIdsByName: Map<string, string>,
  unmatchedNotes: Set<string>,
): NoteRow[] {
  const rows: NoteRow[] = [];
  const added = new Set<string>();

  const findNoteId = (name: string) => noteIdsByName.get(normalizeText(name));

  const addNotes = (names: string[], position: NotePosition) => {
    for (const name of names) {
      const noteId = findNoteId(name);
      if (!noteId) {
        unmatchedNotes.add(name);
        continue;
      }
      const key = `${noteId}:${position}`;
      if (added.has(key)) continue;
      added.add(key);
      rows.push({ noteId, position, sortOrder: rows.length });
    }
  };

  addNotes(perfume.top_notes, NotePosition.TOP);
  addNotes(perfume.heart_notes, NotePosition.HEART);
  addNotes(perfume.base_notes, NotePosition.BASE);

  const notesInPyramid = new Set(rows.map((row) => row.noteId));
  const notesOutsidePyramid = perfume.notes.filter((name) => {
    const noteId = findNoteId(name);
    return !noteId || !notesInPyramid.has(noteId);
  });
  addNotes(notesOutsidePyramid, NotePosition.UNSPECIFIED);

  return rows;
}
