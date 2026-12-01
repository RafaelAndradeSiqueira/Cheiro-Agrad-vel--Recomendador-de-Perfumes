import { normalizeText, stableStringify } from './text';
import { cosineSimilarity, parseVectorLiteral, toVectorLiteral, weightedMean } from './vector';

describe('normalizeText', () => {
  it('remove acentos e normaliza espaços e caixa', () => {
    expect(normalizeText('  Acqua di GIÒ   Profondo ')).toBe('acqua di gio profondo');
    expect(normalizeText("Rose of No Man's Land")).toBe("rose of no man's land");
  });
});

describe('stableStringify', () => {
  it('é estável independentemente da ordem das chaves', () => {
    expect(stableStringify({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(
      stableStringify({ a: [2, { c: 2, d: 1 }], b: 1 }),
    );
  });
});

describe('vetores', () => {
  it('calcula cosseno e média normalizada', () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    const mean = weightedMean([
      [1, 0],
      [0, 1],
    ]);
    expect(Math.hypot(...mean)).toBeCloseTo(1);
    expect(mean[0]).toBeCloseTo(mean[1]);
  });

  it('converte para o formato do pgvector e de volta', () => {
    expect(parseVectorLiteral(toVectorLiteral([0.5, -1, 2]))).toEqual([0.5, -1, 2]);
  });
});
