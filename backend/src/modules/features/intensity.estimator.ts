import { INTENSITY_CONFIG } from '../../config/intensity.config';
import { clamp } from '../../common/utils/text';
import { IntensityLevel } from '../../generated/prisma/enums';
import { PerfumeFacts } from '../catalog/perfume-facts';
import { materialFamilyShares } from './feature-extractor';

export interface IntensityEstimate {
  score: number;
  level: IntensityLevel;
  source: 'concentration+character' | 'character';
}

export function intensityLevelFor(score: number): IntensityLevel {
  if (score < INTENSITY_CONFIG.thresholds.soft) return IntensityLevel.SOFT;
  if (score >= INTENSITY_CONFIG.thresholds.intense) return IntensityLevel.INTENSE;
  return IntensityLevel.MODERATE;
}

export const INTENSITY_TARGETS: Record<IntensityLevel, number> = {
  SOFT: 0.4,
  MODERATE: 0.57,
  INTENSE: 0.73,
};

export function estimateIntensity(facts: PerfumeFacts): IntensityEstimate {
  const cfg = INTENSITY_CONFIG;
  const characterPart = facts.characters.reduce(
    (sum, tag) => sum + (cfg.characterWeights[tag] ?? 0),
    0,
  );
  const shares = materialFamilyShares(facts);
  const heavy = cfg.heavyMaterialFamilies.reduce((sum, family) => sum + (shares[family] ?? 0), 0);
  const light = cfg.lightMaterialFamilies.reduce((sum, family) => sum + (shares[family] ?? 0), 0);
  const characterScore = clamp(
    0.5 + characterPart + heavy * cfg.heavyMaterialWeight - light * cfg.lightMaterialWeight,
  );

  const concentration = facts.concentration
    ? cfg.concentrationLevels[facts.concentration]
    : undefined;
  if (concentration === undefined) {
    return { score: characterScore, level: intensityLevelFor(characterScore), source: 'character' };
  }
  const score = clamp(
    cfg.concentrationWeight * concentration + (1 - cfg.concentrationWeight) * characterScore,
  );
  return { score, level: intensityLevelFor(score), source: 'concentration+character' };
}
