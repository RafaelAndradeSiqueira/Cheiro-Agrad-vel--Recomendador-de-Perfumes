import { Injectable } from '@nestjs/common';
import { GenderHint, NotePosition } from '../../generated/prisma/enums';
import { PrismaService } from '../../infra/prisma/prisma.service';

export interface PerfumeNoteFact {
  noteId: string;
  name: string;
  labelPt: string | null;
  materialFamily: string | null;
  position: NotePosition;
  sortOrder: number;
}

export interface PerfumeFacts {
  id: string;
  sourceId: string;
  name: string;
  houseId: string;
  houseName: string;
  houseType: string | null;
  family: string;
  secondaryFamily: string | null;
  characters: string[];
  seasons: string[];
  timesOfDay: string[];
  concentration: string | null;
  description: string;
  popularityRank: number | null;
  sourceUrl: string;
  imageUrl: string | null;
  genderHint: GenderHint | null;
  notes: PerfumeNoteFact[];
}

const POSITION_ORDER: Record<NotePosition, number> = { TOP: 0, HEART: 1, BASE: 2, UNSPECIFIED: 3 };

@Injectable()
export class PerfumeFactsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async load(ids?: readonly string[]): Promise<PerfumeFacts[]> {
    const rows = await this.prisma.perfume.findMany({
      where: ids ? { id: { in: [...ids] } } : undefined,
      include: { house: true, notes: { include: { note: true } } },
      orderBy: { sourceId: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      sourceId: row.sourceId,
      name: row.name,
      houseId: row.houseId,
      houseName: row.house.name,
      houseType: row.house.type,
      family: row.family,
      secondaryFamily: row.secondaryFamily,
      characters: row.characters,
      seasons: row.seasons,
      timesOfDay: row.timesOfDay,
      concentration: row.concentration,
      description: row.description,
      popularityRank: row.popularityRank,
      sourceUrl: row.sourceUrl,
      imageUrl: row.imageUrl,
      genderHint: row.genderHint,
      notes: row.notes
        .map((pn) => ({
          noteId: pn.noteId,
          name: pn.note.name,
          labelPt: pn.note.labelPt,
          materialFamily: pn.note.materialFamily,
          position: pn.position,
          sortOrder: pn.sortOrder,
        }))
        .sort(
          (a, b) =>
            POSITION_ORDER[a.position] - POSITION_ORDER[b.position] || a.sortOrder - b.sortOrder,
        ),
    }));
  }

  async loadMap(ids: readonly string[]): Promise<Map<string, PerfumeFacts>> {
    const facts = await this.load(ids);
    return new Map(facts.map((fact) => [fact.id, fact]));
  }
}

export const POSITION_WEIGHTS: Record<NotePosition, number> = {
  BASE: 1,
  HEART: 0.85,
  TOP: 0.65,
  UNSPECIFIED: 0.8,
};

export const hasPyramid = (facts: PerfumeFacts): boolean =>
  facts.notes.some((note) => note.position !== NotePosition.UNSPECIFIED);
