import { IntensityLevel, NotePosition, Occasion } from '../../generated/prisma/enums';
import { makeFacts } from '../../test-utils/fixtures';
import { extractFeatures } from './feature-extractor';
import { estimateIntensity } from './intensity.estimator';
import { classifyOccasions, combinedOccasionFit } from './occasion.classifier';

const freshCitrus = makeFacts({
  family: 'Sunlit Citrus',
  characters: ['fresh', 'citrusy', 'clean'],
  seasons: ['spring', 'summer'],
  timesOfDay: ['day'],
  concentration: 'eau-de-cologne',
  noteSpecs: [
    ['Bergamot', NotePosition.TOP, 'Citrus'],
    ['Lemon', NotePosition.TOP, 'Citrus'],
    ['Neroli', NotePosition.HEART, 'White floral'],
    ['Musk', NotePosition.BASE, 'Musk'],
  ],
});

const amberOud = makeFacts({
  family: 'Oud Court',
  secondaryFamily: 'Amber & Resin',
  characters: ['warm', 'amber', 'resinous', 'rich'],
  seasons: ['autumn', 'winter'],
  timesOfDay: ['evening', 'night'],
  concentration: 'extrait',
  noteSpecs: [
    ['Saffron', NotePosition.TOP, 'Spice'],
    ['Oud', NotePosition.BASE, 'Oud'],
    ['Amber', NotePosition.BASE, 'Amber'],
    ['Labdanum', NotePosition.BASE, 'Resin & incense'],
  ],
});

describe('estimateIntensity', () => {
  it('estima colônia cítrica como mais suave que um extrait de oud', () => {
    const light = estimateIntensity(freshCitrus);
    const heavy = estimateIntensity(amberOud);
    expect(light.score).toBeLessThan(heavy.score);
    expect(light.level).toBe(IntensityLevel.SOFT);
    expect(heavy.level).toBe(IntensityLevel.INTENSE);
  });

  it('usa só o caráter quando a concentração não foi informada', () => {
    expect(estimateIntensity({ ...freshCitrus, concentration: null }).source).toBe('character');
    expect(estimateIntensity(freshCitrus).source).toBe('concentration+character');
  });
});

describe('classifyOccasions', () => {
  const freshScores = classifyOccasions(
    extractFeatures(freshCitrus, estimateIntensity(freshCitrus).score),
  );
  const oudScores = classifyOccasions(extractFeatures(amberOud, estimateIntensity(amberOud).score));

  it('considera o perfil cítrico fresco mais adequado à academia que o oud ambarado', () => {
    expect(freshScores.GYM.score).toBeGreaterThan(0.6);
    expect(oudScores.GYM.score).toBeLessThan(0.3);
  });

  it('considera o oud ambarado mais adequado a ocasiões especiais que à academia', () => {
    expect(oudScores.SPECIAL.score).toBeGreaterThan(oudScores.GYM.score);
    expect(oudScores.SPECIAL.score).toBeGreaterThan(freshScores.SPECIAL.score);
  });

  it('explica os scores com fatores em português', () => {
    expect(freshScores.GYM.reasons.positive.length).toBeGreaterThan(0);
    expect(oudScores.GYM.reasons.negative.join(' ')).toMatch(/caráter|notas|intensidade|família/);
  });

  it('a adequação combinada penaliza quem vai mal em uma das ocasiões', () => {
    const fit = combinedOccasionFit(freshScores, [Occasion.GYM, Occasion.SPECIAL]);
    const mean = (freshScores.GYM.score + freshScores.SPECIAL.score) / 2;
    expect(fit).toBeLessThan(mean);
  });
});
