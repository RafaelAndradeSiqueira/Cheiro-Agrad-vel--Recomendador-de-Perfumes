import { normalizeText } from '../../../common/utils/text';
import { cosineSimilarity } from '../../../common/utils/vector';
import { RankedCandidate } from '../recommendation.types';

export interface DiversityOptions {
  size: number;
  lambda: number;
  redundancyRange: { floor: number; ceiling: number };
  maxPerHouse: number;
  maxPerFlankerGroup: number;
  maxPerFamily: number;
  maxScoreGap: number;
}

const STOP_WORDS = new Set([
  'the',
  'le',
  'la',
  'les',
  'l',
  'el',
  'de',
  'du',
  'des',
  'a',
  'an',
  'eau',
  'mr',
  'mrs',
  'ms',
]);

export function flankerGroupKey(houseId: string, name: string): string {
  const words = normalizeText(name)
    .split(/[\s'-]+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
  return `${houseId}:${words[0] ?? normalizeText(name)}`;
}

export function selectDiverse(
  ranked: readonly RankedCandidate[],
  options: DiversityOptions,
): RankedCandidate[] {
  const sorted = [...ranked].sort((a, b) => b.finalScore - a.finalScore);
  const top = sorted[0]?.finalScore ?? 0;
  let pool = sorted.filter((item) => item.finalScore >= top - options.maxScoreGap);
  if (pool.length < options.size * 2)
    pool = sorted.slice(0, Math.max(options.size * 3, pool.length));
  let rest = sorted.slice(pool.length);
  const selected: RankedCandidate[] = [];
  const perHouse = new Map<string, number>();
  const perGroup = new Map<string, number>();
  const perFamily = new Map<string, number>();
  const { floor, ceiling } = options.redundancyRange;
  const redundancyOf = (cos: number) => Math.min(1, Math.max(0, (cos - floor) / (ceiling - floor)));

  while (selected.length < options.size && pool.length > 0) {
    let bestIndex = -1;
    let bestValue = -Infinity;
    for (let i = 0; i < pool.length; i++) {
      const item = pool[i];
      const { houseId, name } = item.candidate.facts;
      if ((perHouse.get(houseId) ?? 0) >= options.maxPerHouse) continue;
      if ((perGroup.get(flankerGroupKey(houseId, name)) ?? 0) >= options.maxPerFlankerGroup)
        continue;
      if ((perFamily.get(item.candidate.facts.family) ?? 0) >= options.maxPerFamily) continue;
      const redundancy = selected.length
        ? Math.max(
            ...selected.map((s) =>
              redundancyOf(cosineSimilarity(s.candidate.vector, item.candidate.vector)),
            ),
          )
        : 0;
      const value = options.lambda * item.finalScore - (1 - options.lambda) * redundancy;
      if (value > bestValue) {
        bestValue = value;
        bestIndex = i;
      }
    }
    if (bestIndex === -1) {
      if (rest.length === 0) break;
      pool = [...pool, ...rest];
      rest = [];
      continue;
    }
    const [chosen] = pool.splice(bestIndex, 1);
    const { houseId, name } = chosen.candidate.facts;
    perHouse.set(houseId, (perHouse.get(houseId) ?? 0) + 1);
    const group = flankerGroupKey(houseId, name);
    perGroup.set(group, (perGroup.get(group) ?? 0) + 1);
    perFamily.set(
      chosen.candidate.facts.family,
      (perFamily.get(chosen.candidate.facts.family) ?? 0) + 1,
    );
    selected.push(chosen);
  }
  return selected;
}
