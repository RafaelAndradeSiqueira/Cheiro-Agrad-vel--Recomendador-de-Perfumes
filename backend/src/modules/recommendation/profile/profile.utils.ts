import { STYLE_DEFINITIONS } from '../../catalog/i18n/labels.pt-BR';

export function normalizeWeights(map: Map<string, number>): Map<string, number> {
  const max = Math.max(0, ...map.values());
  if (max === 0) return map;
  return new Map([...map.entries()].map(([key, value]) => [key, value / max]));
}

export function stylesToCharacters(styles: readonly string[]): Map<string, number> {
  const characters = new Map<string, number>();
  for (const style of styles) {
    const definition = STYLE_DEFINITIONS[style];
    if (!definition) continue;
    definition.characters.forEach((tag, index) => {
      const weight = index === 0 ? 1 : 0.7;
      characters.set(tag, Math.max(characters.get(tag) ?? 0, weight));
    });
  }
  return characters;
}
