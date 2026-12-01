import { normalizeText } from '../../common/utils/text';
import { ExplanationOutput } from './explanation.schema';
import { ExplanationCandidate, ItemExplanation } from './explanation.types';

const MAX_HIGHLIGHTS = 4;

export function reconcileExplanation(
  output: ExplanationOutput,
  candidates: readonly ExplanationCandidate[],
): { items: Map<string, ItemExplanation>; missing: string[]; rejectedIds: string[] } {
  const byNormalizedId = new Map(candidates.map((c) => [c.perfumeId.toLowerCase(), c]));
  const items = new Map<string, ItemExplanation>();
  const rejectedIds: string[] = [];

  for (const item of output.items) {
    const candidate = byNormalizedId.get(item.perfumeId.trim().toLowerCase());
    if (!candidate || items.has(candidate.perfumeId)) {
      rejectedIds.push(item.perfumeId);
      continue;
    }
    const noteIndex = new Map<string, string>();
    const allNotes = [
      ...candidate.notes.top,
      ...candidate.notes.heart,
      ...candidate.notes.base,
      ...candidate.notes.other,
    ];
    for (const name of allNotes) {
      noteIndex.set(normalizeText(name), name);
      const labelPt = candidate.noteLabels[name];
      if (labelPt) noteIndex.set(normalizeText(labelPt), name);
    }
    const highlighted = [
      ...new Set(
        item.highlightedNotes
          .map((n) => noteIndex.get(normalizeText(n)))
          .filter((n): n is string => !!n),
      ),
    ].slice(0, MAX_HIGHLIGHTS);

    items.set(candidate.perfumeId, {
      reason: item.reason.trim(),
      occasionNote: item.occasionNote.trim(),
      highlightedNotes: highlighted.length
        ? highlighted
        : candidate.matchedNotes.slice(0, MAX_HIGHLIGHTS),
    });
  }

  const missing = candidates.filter((c) => !items.has(c.perfumeId)).map((c) => c.perfumeId);
  return { items, missing, rejectedIds };
}
