import { GenderHint } from '../../generated/prisma/enums';
import { normalizeText } from '../../common/utils/text';

const MASCULINE_PATTERNS = [
  /\bpour homme\b/,
  /\bhomme\b/,
  /\bfor men\b/,
  /\bmen\b/,
  /\bman\b(?!')/,
  /\bfor him\b/,
  /\bhim\b/,
  /\bpour lui\b/,
  /\buomo\b/,
  /\bhombre\b/,
  /\ble male\b/,
];

const FEMININE_PATTERNS = [
  /\bpour femme\b/,
  /\bfemme\b/,
  /\bfor women\b/,
  /\bwomen\b/,
  /\bwoman\b/,
  /\bfor her\b/,
  /\bher\b/,
  /\bpour elle\b/,
  /\bdonna\b/,
  /\bmujer\b/,
];

export interface GenderHintResult {
  hint: GenderHint | null;
  matchedTerm: string | null;
}

export function inferGenderHintFromName(name: string): GenderHintResult {
  const normalized = normalizeText(name);
  const masculine = MASCULINE_PATTERNS.find((pattern) => pattern.test(normalized));
  const feminine = FEMININE_PATTERNS.find((pattern) => pattern.test(normalized));

  if (masculine && !feminine) {
    return { hint: GenderHint.MASCULINE, matchedTerm: normalized.match(masculine)?.[0] ?? null };
  }
  if (feminine && !masculine) {
    return { hint: GenderHint.FEMININE, matchedTerm: normalized.match(feminine)?.[0] ?? null };
  }
  return { hint: null, matchedTerm: null };
}
