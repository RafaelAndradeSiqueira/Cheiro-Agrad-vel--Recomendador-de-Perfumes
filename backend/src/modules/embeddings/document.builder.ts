import { NotePosition } from '../../generated/prisma/enums';
import { hasPyramid, PerfumeFacts } from '../catalog/perfume-facts';
import { materialFamilyShares } from '../features/feature-extractor';

export const DOCUMENT_TEMPLATE_VERSION = 'perfume-doc-v1';

const list = (items: readonly string[]) => items.join(', ');

function dominantMaterialFamilies(shares: Record<string, number>, max = 3): string[] {
  return Object.entries(shares)
    .filter(([, share]) => share >= 0.12)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([family]) => family.toLowerCase());
}

export function buildPerfumeDocument(facts: PerfumeFacts): string {
  const lines: string[] = [];
  lines.push(
    `Olfactory family: ${facts.family}${facts.secondaryFamily ? `; secondary family: ${facts.secondaryFamily}` : ''}.`,
  );
  if (facts.characters.length) lines.push(`Character: ${list(facts.characters)}.`);

  const notesAt = (position: NotePosition) =>
    facts.notes.filter((n) => n.position === position).map((n) => n.name);
  if (hasPyramid(facts)) {
    const top = notesAt(NotePosition.TOP);
    const heart = notesAt(NotePosition.HEART);
    const base = notesAt(NotePosition.BASE);
    const other = notesAt(NotePosition.UNSPECIFIED);
    if (top.length) lines.push(`Top notes: ${list(top)}.`);
    if (heart.length) lines.push(`Heart notes: ${list(heart)}.`);
    if (base.length) lines.push(`Base notes: ${list(base)}.`);
    if (other.length) lines.push(`Other notes: ${list(other)}.`);
  } else {
    lines.push(`Notes: ${list(facts.notes.map((n) => n.name))}.`);
  }

  const dominant = dominantMaterialFamilies(materialFamilyShares(facts));
  if (dominant.length) lines.push(`Dominant note families: ${list(dominant)}.`);
  if (facts.seasons.length) lines.push(`Seasons: ${list(facts.seasons)}.`);
  if (facts.timesOfDay.length) lines.push(`Time of day: ${list(facts.timesOfDay)}.`);
  if (facts.concentration) lines.push(`Concentration: ${facts.concentration.replace(/-/g, ' ')}.`);
  lines.push(`Description: ${facts.description}`);
  return lines.join('\n');
}

export interface PreferenceDocumentInput {
  families: string[];
  characters: string[];
  noteNames: string[];
  noteMaterialFamilies: string[];
}

export function buildPreferenceDocument(input: PreferenceDocumentInput): string {
  const lines: string[] = [];
  if (input.families.length) lines.push(`Olfactory family: ${list(input.families)}.`);
  if (input.characters.length) lines.push(`Character: ${list(input.characters)}.`);
  if (input.noteNames.length) lines.push(`Notes: ${list(input.noteNames)}.`);
  const counts = new Map<string, number>();
  input.noteMaterialFamilies.forEach((f) => counts.set(f, (counts.get(f) ?? 0) + 1));
  const dominant = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([family]) => family.toLowerCase());
  if (dominant.length) lines.push(`Dominant note families: ${list(dominant)}.`);
  return lines.join('\n');
}
