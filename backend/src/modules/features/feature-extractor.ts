import { INTENSITY_CONFIG } from '../../config/intensity.config';
import { clamp } from '../../common/utils/text';
import { PerfumeFacts, POSITION_WEIGHTS } from '../catalog/perfume-facts';

export type FeatureVector = Record<string, number>;

export function materialFamilyShares(facts: PerfumeFacts): Record<string, number> {
  const totals: Record<string, number> = {};
  let sum = 0;
  for (const note of facts.notes) {
    if (!note.materialFamily) continue;
    const weight = POSITION_WEIGHTS[note.position];
    totals[note.materialFamily] = (totals[note.materialFamily] ?? 0) + weight;
    sum += weight;
  }
  if (sum === 0) return {};
  return Object.fromEntries(Object.entries(totals).map(([family, value]) => [family, value / sum]));
}

export function extractFeatures(facts: PerfumeFacts, intensityScore: number): FeatureVector {
  const features: FeatureVector = {};
  facts.characters.forEach((tag) => (features[`char:${tag}`] = 1));
  features[`family:${facts.family}`] = 1;
  if (facts.secondaryFamily && facts.secondaryFamily !== facts.family) {
    features[`family:${facts.secondaryFamily}`] = 0.5;
  }
  facts.seasons.forEach((season) => (features[`season:${season}`] = 1));
  facts.timesOfDay.forEach((time) => (features[`time:${time}`] = 1));
  for (const [family, share] of Object.entries(materialFamilyShares(facts))) {
    features[`mat:${family}`] = share;
  }
  const concentration = facts.concentration
    ? INTENSITY_CONFIG.concentrationLevels[facts.concentration]
    : undefined;
  if (concentration !== undefined) features.conc = concentration;
  features.versatility = (facts.seasons.length + facts.timesOfDay.length) / 7;

  features.intensity_high = clamp((intensityScore - 0.6) / 0.2);
  features.intensity_low = clamp((0.52 - intensityScore) / 0.15);
  features.intensity_mid = clamp(1 - Math.abs(intensityScore - 0.57) / 0.12);
  return features;
}
