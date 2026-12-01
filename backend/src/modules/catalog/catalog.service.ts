import { Injectable, NotFoundException } from '@nestjs/common';
import { normalizeText } from '../../common/utils/text';
import { Prisma } from '../../generated/prisma/client';
import { IntensityLevel, Occasion } from '../../generated/prisma/enums';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  CHARACTER_LABELS,
  FAMILY_LABELS,
  INTENSITY_LABELS,
  OCCASION_LABELS,
  OCCASION_SHORT_LABELS,
  STYLE_DEFINITIONS,
  label,
} from './i18n/labels.pt-BR';
import { PerfumeFactsRepository } from './perfume-facts';
import { PerfumeCardView, SCENTO_ATTRIBUTION, toPerfumeCard } from './perfume.presenter';

export interface PerfumeSearchItem {
  id: string;
  name: string;
  house: string;
  family: { key: string; label: string };
}

export interface NoteSearchItem {
  id: string;
  name: string;
  label: string;
  materialFamily: string | null;
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly facts: PerfumeFactsRepository,
  ) {}

  private withFuzzyThreshold<T>(query: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL pg_trgm.word_similarity_threshold = 0.4');
      return query(tx);
    });
  }

  async searchPerfumes(query: string, limit: number): Promise<PerfumeSearchItem[]> {
    const q = normalizeText(query);
    if (q.length < 2) return [];
    const rows = await this.withFuzzyThreshold(
      (tx) =>
        tx.$queryRaw<{ id: string; name: string; house: string; family: string }[]>`
        SELECT p.id, p.name, h.name AS house, p.family
        FROM perfumes p
        JOIN houses h ON h.id = p.house_id
        WHERE p.search_text LIKE ${'%' + q + '%'} OR ${q} <% p.search_text
        ORDER BY (p.search_text LIKE ${q + '%'}) DESC,
                 word_similarity(${q}, p.search_text) DESC,
                 p.popularity_rank ASC NULLS LAST,
                 p.name ASC
        LIMIT ${limit}`,
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      house: row.house,
      family: { key: row.family, label: label(FAMILY_LABELS, row.family) },
    }));
  }

  async searchNotes(query: string, limit: number): Promise<NoteSearchItem[]> {
    const q = normalizeText(query);
    if (q.length < 2) return [];
    const rows = await this.withFuzzyThreshold(
      (tx) =>
        tx.$queryRaw<
          { id: string; name: string; label_pt: string | null; material_family: string | null }[]
        >`
        SELECT n.id, n.name, n.label_pt, n.material_family
        FROM notes n
        WHERE n.search_text LIKE ${'%' + q + '%'} OR ${q} <% n.search_text
        ORDER BY (n.search_text LIKE ${q + '%'}) DESC,
                 word_similarity(${q}, n.search_text) DESC,
                 (SELECT COUNT(*) FROM perfume_notes pn WHERE pn.note_id = n.id) DESC
        LIMIT ${limit}`,
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      label: row.label_pt ?? row.name,
      materialFamily: row.material_family,
    }));
  }

  async getPerfume(id: string): Promise<PerfumeCardView> {
    const [facts] = await this.facts.load([id]);
    if (!facts) throw new NotFoundException('Perfume não encontrado.');
    const features = await this.prisma.perfumeFeatures.findUnique({ where: { perfumeId: id } });
    return toPerfumeCard(
      facts,
      features ? { level: features.intensityLevel, score: features.intensityScore } : null,
    );
  }

  async getNotesByIds(ids: readonly string[]): Promise<NoteSearchItem[]> {
    if (ids.length === 0) return [];
    const notes = await this.prisma.note.findMany({ where: { id: { in: [...ids] } } });
    return notes.map((n) => ({
      id: n.id,
      name: n.name,
      label: n.labelPt ?? n.name,
      materialFamily: n.materialFamily,
    }));
  }

  async getMeta() {
    const familyCounts = await this.prisma.perfume.groupBy({
      by: ['family'],
      _count: { _all: true },
    });
    const total = await this.prisma.perfume.count();
    return {
      totalPerfumes: total,
      families: familyCounts
        .map((row) => ({
          key: row.family,
          label: label(FAMILY_LABELS, row.family),
          count: row._count._all,
        }))
        .sort((a, b) => b.count - a.count),
      characters: Object.entries(CHARACTER_LABELS).map(([key, value]) => ({ key, label: value })),
      styles: Object.entries(STYLE_DEFINITIONS).map(([key, def]) => ({ key, label: def.label })),
      occasions: (Object.keys(OCCASION_LABELS) as Occasion[]).map((key) => ({
        key,
        label: OCCASION_LABELS[key],
        shortLabel: OCCASION_SHORT_LABELS[key],
      })),
      intensityLevels: (Object.keys(INTENSITY_LABELS) as IntensityLevel[]).map((key) => ({
        key,
        label: INTENSITY_LABELS[key],
      })),
      attribution: SCENTO_ATTRIBUTION,
    };
  }
}
