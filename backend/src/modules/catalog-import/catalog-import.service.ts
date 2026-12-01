import { Injectable, Logger } from '@nestjs/common';
import { normalizeText } from '../../common/utils/text';
import { Prisma } from '../../generated/prisma/client';
import { ImportStatus } from '../../generated/prisma/enums';
import { PrismaService } from '../../infra/prisma/prisma.service';
import {
  buildNoteRows,
  hasChanges,
  perfumeContentHash,
  toHouseData,
  toNoteData,
  toPerfumeData,
  withHousesReferencedByPerfumes,
} from './catalog-import.mappers';
import { GenderHintResult, inferGenderHintFromName } from './gender-hint';
import { ScentoReader } from './scento.reader';
import { ScentoDataset, ScentoHouse, ScentoMaterial, ScentoPerfume } from './scento.schema';

export { IMPORT_NORMALIZER_VERSION } from './catalog-import.mappers';

const SOURCE = 'scento';
const PERFUME_IMPORT_CONCURRENCY = 20;
const MAX_GENDER_SAMPLES = 400;

interface Counter {
  inserted: number;
  updated: number;
  unchanged: number;
}

export interface ImportStats {
  version: string;
  houses: Counter;
  notes: Counter;
  perfumes: Counter;
  missingFromSource: number;
  rejectedRows: ScentoDataset['rejected'];
  unmatchedNotes: string[];
  genderHints: { masculine: number; feminine: number; samples: string[] };
}

interface ExistingPerfume {
  id: string;
  contentHash: string;
}

interface PerfumeImportContext {
  existing: Map<string, ExistingPerfume>;
  houseIds: Map<string, string>;
  noteIdsByName: Map<string, string>;
  unmatchedNotes: Set<string>;
  stats: ImportStats;
}

const emptyCounter = (): Counter => ({ inserted: 0, updated: 0, unchanged: 0 });

function emptyStats(dataset: ScentoDataset): ImportStats {
  return {
    version: dataset.version,
    houses: emptyCounter(),
    notes: emptyCounter(),
    perfumes: emptyCounter(),
    missingFromSource: 0,
    rejectedRows: dataset.rejected,
    unmatchedNotes: [],
    genderHints: { masculine: 0, feminine: 0, samples: [] },
  };
}

@Injectable()
export class CatalogImportService {
  private readonly logger = new Logger(CatalogImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: ScentoReader,
  ) {}

  async run(directory?: string): Promise<ImportStats> {
    const dataset = await this.reader.read(directory);
    const importRun = await this.prisma.catalogImport.create({
      data: { source: SOURCE, version: dataset.version, status: ImportStatus.RUNNING },
    });

    try {
      const stats = emptyStats(dataset);
      const houses = withHousesReferencedByPerfumes(dataset.houses, dataset.perfumes);
      const houseIds = await this.importHouses(houses, stats.houses);
      const noteIdsByName = await this.importNotes(dataset.materials, stats.notes);
      await this.importPerfumes(dataset.perfumes, houseIds, noteIdsByName, stats);
      stats.missingFromSource = await this.countPerfumesMissingFrom(dataset.perfumes);

      await this.prisma.catalogImport.update({
        where: { id: importRun.id },
        data: {
          status: ImportStatus.SUCCEEDED,
          finishedAt: new Date(),
          stats: stats as unknown as Prisma.InputJsonValue,
        },
      });
      return stats;
    } catch (error) {
      await this.prisma.catalogImport.update({
        where: { id: importRun.id },
        data: {
          status: ImportStatus.FAILED,
          finishedAt: new Date(),
          error: (error as Error).message,
        },
      });
      throw error;
    }
  }

  private async importHouses(
    houses: ScentoHouse[],
    counter: Counter,
  ): Promise<Map<string, string>> {
    const existing = new Map(
      (await this.prisma.house.findMany()).map((house) => [house.sourceId, house]),
    );
    const idsBySourceId = new Map<string, string>();

    for (const house of houses) {
      const data = toHouseData(house);
      const current = existing.get(house.id);

      if (!current) {
        const created = await this.prisma.house.create({ data: { sourceId: house.id, ...data } });
        idsBySourceId.set(house.id, created.id);
        counter.inserted++;
        continue;
      }

      idsBySourceId.set(house.id, current.id);
      if (hasChanges(current, data)) {
        await this.prisma.house.update({ where: { id: current.id }, data });
        counter.updated++;
      } else {
        counter.unchanged++;
      }
    }
    return idsBySourceId;
  }

  private async importNotes(
    materials: ScentoMaterial[],
    counter: Counter,
  ): Promise<Map<string, string>> {
    const existing = new Map(
      (await this.prisma.note.findMany()).map((note) => [note.sourceId, note]),
    );
    const noteIdsByName = new Map<string, string>();

    for (const material of materials) {
      const data = toNoteData(material);
      const current = existing.get(material.id);
      let noteId: string;

      if (!current) {
        noteId = (await this.prisma.note.create({ data: { sourceId: material.id, ...data } })).id;
        counter.inserted++;
      } else {
        noteId = current.id;
        if (hasChanges(current, data)) {
          await this.prisma.note.update({ where: { id: noteId }, data });
          counter.updated++;
        } else {
          counter.unchanged++;
        }
      }

      for (const name of [material.name, ...material.aliases]) {
        const key = normalizeText(name);
        if (key && !noteIdsByName.has(key)) noteIdsByName.set(key, noteId);
      }
    }
    return noteIdsByName;
  }

  private async importPerfumes(
    perfumes: ScentoPerfume[],
    houseIds: Map<string, string>,
    noteIdsByName: Map<string, string>,
    stats: ImportStats,
  ): Promise<void> {
    const rows = await this.prisma.perfume.findMany({
      select: { id: true, sourceId: true, contentHash: true },
    });
    const context: PerfumeImportContext = {
      existing: new Map(rows.map((row) => [row.sourceId, row])),
      houseIds,
      noteIdsByName,
      unmatchedNotes: new Set(),
      stats,
    };

    for (let start = 0; start < perfumes.length; start += PERFUME_IMPORT_CONCURRENCY) {
      const batch = perfumes.slice(start, start + PERFUME_IMPORT_CONCURRENCY);
      await Promise.all(batch.map((perfume) => this.importPerfume(perfume, context)));
    }

    stats.unmatchedNotes = [...context.unmatchedNotes].sort();
    if (stats.unmatchedNotes.length > 0) {
      this.logger.warn(
        `${stats.unmatchedNotes.length} notas sem correspondência em materials.csv foram ignoradas`,
      );
    }
  }

  private async importPerfume(
    perfume: ScentoPerfume,
    context: PerfumeImportContext,
  ): Promise<void> {
    const { stats } = context;
    const gender = inferGenderHintFromName(perfume.name);
    this.recordGenderHint(perfume, gender, stats);

    const contentHash = perfumeContentHash(perfume);
    const current = context.existing.get(perfume.id);
    if (current?.contentHash === contentHash) {
      stats.perfumes.unchanged++;
      return;
    }

    const houseId = context.houseIds.get(perfume.house_id)!;
    const data = toPerfumeData(perfume, houseId, gender, contentHash);
    const noteRows = buildNoteRows(perfume, context.noteIdsByName, context.unmatchedNotes);
    const notes = { createMany: { data: noteRows } };

    if (!current) {
      await this.prisma.perfume.create({ data: { sourceId: perfume.id, ...data, notes } });
      stats.perfumes.inserted++;
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.perfumeNote.deleteMany({ where: { perfumeId: current.id } });
      await tx.perfume.update({ where: { id: current.id }, data: { ...data, notes } });
    });
    stats.perfumes.updated++;
  }

  private recordGenderHint(
    perfume: ScentoPerfume,
    gender: GenderHintResult,
    stats: ImportStats,
  ): void {
    if (!gender.hint) return;
    const hints = stats.genderHints;
    if (gender.hint === 'MASCULINE') hints.masculine++;
    if (gender.hint === 'FEMININE') hints.feminine++;
    if (hints.samples.length < MAX_GENDER_SAMPLES) {
      hints.samples.push(
        `${perfume.name} (${perfume.house}) -> ${gender.hint} [${gender.matchedTerm}]`,
      );
    }
  }

  private async countPerfumesMissingFrom(perfumes: ScentoPerfume[]): Promise<number> {
    const sourceIds = new Set(perfumes.map((perfume) => perfume.id));
    const stored = await this.prisma.perfume.findMany({ select: { sourceId: true } });
    return stored.filter((perfume) => !sourceIds.has(perfume.sourceId)).length;
  }
}
