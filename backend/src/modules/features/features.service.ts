import { Injectable, Logger } from '@nestjs/common';
import { INTENSITY_CONFIG } from '../../config/intensity.config';
import { OCCASION_MODEL } from '../../config/occasion.config';
import { Prisma } from '../../generated/prisma/client';
import { IntensityLevel, Occasion } from '../../generated/prisma/enums';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { PerfumeFactsRepository } from '../catalog/perfume-facts';
import { extractFeatures } from './feature-extractor';
import { estimateIntensity } from './intensity.estimator';
import { classifyOccasions, OccasionReasons, OccasionScores } from './occasion.classifier';

export const CLASSIFIER_VERSION = `${OCCASION_MODEL.version}+${INTENSITY_CONFIG.version}`;

export interface PerfumeDerived {
  intensityScore: number;
  intensityLevel: IntensityLevel;
  intensitySource: string;
  occasions: OccasionScores;
}

export interface FeaturesReport {
  version: string;
  perfumes: number;
  intensity: Record<IntensityLevel, number>;
  occasions: Record<Occasion, { mean: number; above60: number; top5: string[] }>;
}

@Injectable()
export class FeaturesService {
  private readonly logger = new Logger(FeaturesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly factsRepository: PerfumeFactsRepository,
  ) {}

  async computeAll(): Promise<FeaturesReport> {
    const facts = await this.factsRepository.load();
    const report: FeaturesReport = {
      version: CLASSIFIER_VERSION,
      perfumes: facts.length,
      intensity: { SOFT: 0, MODERATE: 0, INTENSE: 0 },
      occasions: {} as FeaturesReport['occasions'],
    };
    const perOccasion = new Map<Occasion, { name: string; score: number }[]>();

    const featureRows: Prisma.PerfumeFeaturesCreateManyInput[] = [];
    const occasionRows: Prisma.PerfumeOccasionScoreCreateManyInput[] = [];
    for (const perfume of facts) {
      const intensity = estimateIntensity(perfume);
      const occasions = classifyOccasions(extractFeatures(perfume, intensity.score));
      report.intensity[intensity.level]++;
      featureRows.push({
        perfumeId: perfume.id,
        intensityScore: intensity.score,
        intensityLevel: intensity.level,
        intensitySource: intensity.source,
        classifierVersion: CLASSIFIER_VERSION,
      });
      for (const [occasion, value] of Object.entries(occasions) as [
        Occasion,
        OccasionScores[Occasion],
      ][]) {
        occasionRows.push({
          perfumeId: perfume.id,
          occasion,
          score: value.score,
          reasons: value.reasons as unknown as Prisma.InputJsonValue,
          classifierVersion: CLASSIFIER_VERSION,
        });
        const list = perOccasion.get(occasion) ?? [];
        list.push({ name: `${perfume.name} (${perfume.houseName})`, score: value.score });
        perOccasion.set(occasion, list);
      }
    }

    await this.prisma.$transaction(
      async (tx) => {
        await tx.perfumeOccasionScore.deleteMany({});
        await tx.perfumeFeatures.deleteMany({});
        await tx.perfumeFeatures.createMany({ data: featureRows });
        await tx.perfumeOccasionScore.createMany({ data: occasionRows });
      },
      { timeout: 120_000 },
    );

    for (const [occasion, list] of perOccasion) {
      list.sort((a, b) => b.score - a.score);
      report.occasions[occasion] = {
        mean: Number((list.reduce((s, x) => s + x.score, 0) / list.length).toFixed(3)),
        above60: list.filter((x) => x.score >= 0.6).length,
        top5: list.slice(0, 5).map((x) => `${x.name} ${x.score.toFixed(2)}`),
      };
    }
    this.logger.log(`Features calculadas para ${facts.length} perfumes (${CLASSIFIER_VERSION})`);
    return report;
  }

  async loadDerived(perfumeIds: readonly string[]): Promise<Map<string, PerfumeDerived>> {
    const [features, scores] = await Promise.all([
      this.prisma.perfumeFeatures.findMany({ where: { perfumeId: { in: [...perfumeIds] } } }),
      this.prisma.perfumeOccasionScore.findMany({ where: { perfumeId: { in: [...perfumeIds] } } }),
    ]);
    const result = new Map<string, PerfumeDerived>();
    for (const f of features) {
      result.set(f.perfumeId, {
        intensityScore: f.intensityScore,
        intensityLevel: f.intensityLevel,
        intensitySource: f.intensitySource,
        occasions: {} as OccasionScores,
      });
    }
    for (const s of scores) {
      const derived = result.get(s.perfumeId);
      if (derived)
        derived.occasions[s.occasion] = {
          score: s.score,
          reasons: s.reasons as unknown as OccasionReasons,
        };
    }
    return result;
  }

  async isUpToDate(): Promise<boolean> {
    const [total, current] = await Promise.all([
      this.prisma.perfume.count(),
      this.prisma.perfumeFeatures.count({ where: { classifierVersion: CLASSIFIER_VERSION } }),
    ]);
    return total > 0 && total === current;
  }
}
