import { Injectable } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import {
  ScentoDataset,
  scentoHouseSchema,
  scentoMaterialSchema,
  scentoPerfumeSchema,
} from './scento.schema';

export const DEFAULT_SCENTO_DIR = join(process.cwd(), 'data', 'scento');

@Injectable()
export class ScentoReader {
  async read(directory = DEFAULT_SCENTO_DIR): Promise<ScentoDataset> {
    const rejected: ScentoDataset['rejected'] = [];

    const [perfumesRaw, housesRaw, materialsRaw, packageRaw] = await Promise.all([
      readFile(join(directory, 'perfumes.jsonl'), 'utf-8'),
      readFile(join(directory, 'houses.csv'), 'utf-8'),
      readFile(join(directory, 'materials.csv'), 'utf-8'),
      readFile(join(directory, 'datapackage.json'), 'utf-8').catch(() => '{}'),
    ]);

    const perfumes = perfumesRaw
      .split(/\r?\n/)
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => line.trim().length > 0)
      .flatMap(({ line, index }) => {
        try {
          return [this.validate(scentoPerfumeSchema, JSON.parse(line))];
        } catch (error) {
          rejected.push({
            file: 'perfumes.jsonl',
            line: index + 1,
            reason: (error as Error).message,
          });
          return [];
        }
      });

    const parseCsv = <T>(file: string, raw: string, schema: z.ZodType<T>): T[] =>
      (
        parse(raw, { columns: true, skip_empty_lines: true, bom: true }) as Record<string, string>[]
      ).flatMap((row, index) => {
        try {
          return [this.validate(schema, row)];
        } catch (error) {
          rejected.push({ file, line: index + 2, reason: (error as Error).message });
          return [];
        }
      });

    const version = (JSON.parse(packageRaw) as { version?: string }).version ?? 'desconhecida';
    return {
      version,
      perfumes,
      houses: parseCsv('houses.csv', housesRaw, scentoHouseSchema),
      materials: parseCsv('materials.csv', materialsRaw, scentoMaterialSchema),
      rejected,
    };
  }

  private validate<T>(schema: z.ZodType<T>, value: unknown): T {
    const result = schema.safeParse(value);
    if (!result.success) throw new Error(z.prettifyError(result.error));
    return result.data;
  }
}
