import { RANKING_CONFIG } from '../../../config/ranking.config';
import { makeCandidate, makeFacts } from '../../../test-utils/fixtures';
import { RankedCandidate } from '../recommendation.types';
import { flankerGroupKey, selectDiverse } from './mmr';

const ranked = (
  name: string,
  houseId: string,
  score: number,
  vector: number[],
  family = 'Sunlit Citrus',
): RankedCandidate => ({
  candidate: makeCandidate(makeFacts({ name, houseId, family }), { vector }),
  finalScore: score,
  compatibility: Math.round(score * 100),
  breakdown: { components: {}, penalties: {} },
  occasionFit: { combined: 0.5, perOccasion: {} },
});

const options = { size: 3, ...RANKING_CONFIG.diversity };

describe('flankerGroupKey', () => {
  it('agrupa flankers da mesma marca pelo nome-raiz', () => {
    expect(flankerGroupKey('ysl', 'Libre')).toBe(flankerGroupKey('ysl', 'Libre Intense'));
    expect(flankerGroupKey('ysl', 'Libre')).toBe(flankerGroupKey('ysl', 'Libre Le Parfum'));
    expect(flankerGroupKey('ysl', 'Libre')).not.toBe(flankerGroupKey('ysl', 'Black Opium'));
  });
});

describe('selectDiverse', () => {
  it('não repete flankers e respeita o limite por marca', () => {
    const result = selectDiverse(
      [
        ranked('Libre', 'ysl', 0.9, [1, 0, 0]),
        ranked('Libre Intense', 'ysl', 0.89, [0.99, 0.1, 0]),
        ranked('Black Opium', 'ysl', 0.88, [0, 1, 0]),
        ranked('Y', 'ysl', 0.87, [0, 0, 1]),
        ranked('Outro', 'dior', 0.8, [0.5, 0.5, 0]),
      ],
      options,
    );
    const names = result.map((r) => r.candidate.facts.name);
    expect(names).toContain('Libre');
    expect(names).not.toContain('Libre Intense');
    expect(result.filter((r) => r.candidate.facts.houseId === 'ysl')).toHaveLength(
      RANKING_CONFIG.diversity.maxPerHouse,
    );
    expect(names).toContain('Outro');
  });

  it('prefere um item menos redundante quando a relevância é parecida', () => {
    const result = selectDiverse(
      [
        ranked('A', 'h1', 0.9, [1, 0, 0]),
        ranked('A-clone', 'h2', 0.86, [1, 0.01, 0]),
        ranked('B', 'h3', 0.85, [0, 1, 0]),
      ],
      { ...options, size: 2 },
    );
    expect(result.map((r) => r.candidate.facts.name)).toEqual(['A', 'B']);
  });

  it('completa a lista com outros relevantes quando os limites esgotam a janela', () => {
    const result = selectDiverse(
      [
        ranked('A1', 'h1', 0.9, [1, 0, 0], 'White Bloom'),
        ranked('A2', 'h2', 0.9, [0, 1, 0], 'White Bloom'),
        ranked('A3', 'h3', 0.9, [0, 0, 1], 'White Bloom'),
        ranked('A4', 'h4', 0.9, [1, 1, 0], 'White Bloom'),
        ranked('A5', 'h5', 0.9, [0, 1, 1], 'White Bloom'),
        ranked('Longe', 'h6', 0.6, [1, 0, 1], 'Wood & Root'),
      ],
      { ...options, size: 5 },
    );
    expect(result).toHaveLength(5);
    expect(result.map((r) => r.candidate.facts.name)).toContain('Longe');
  });
});
