export function dot(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

export function norm(a: readonly number[]): number {
  return Math.sqrt(dot(a, a));
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  const denominator = norm(a) * norm(b);
  return denominator === 0 ? 0 : dot(a, b) / denominator;
}

export function normalize(a: readonly number[]): number[] {
  const n = norm(a);
  return n === 0 ? [...a] : a.map((x) => x / n);
}

export function weightedMean(
  vectors: readonly (readonly number[])[],
  weights?: readonly number[],
): number[] {
  if (vectors.length === 0) throw new Error('weightedMean: lista de vetores vazia');
  const dims = vectors[0].length;
  const result = new Array<number>(dims).fill(0);
  vectors.forEach((vector, index) => {
    const w = weights?.[index] ?? 1;
    for (let i = 0; i < dims; i++) result[i] += vector[i] * w;
  });
  return normalize(result);
}

export function toVectorLiteral(vector: readonly number[]): string {
  return `[${vector.join(',')}]`;
}

export function parseVectorLiteral(literal: string): number[] {
  return JSON.parse(literal) as number[];
}
