import { z } from 'zod';

const stringList = z
  .array(z.string().trim())
  .default([])
  .transform((items) => items.filter(Boolean));
const optionalText = z
  .string()
  .nullish()
  .transform((value) => (value && value.trim() ? value.trim() : null));
const optionalInt = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isInteger(parsed) ? parsed : null;
  });

export const scentoPerfumeSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  house_id: z.string().trim().min(1),
  house: z.string().trim().min(1),
  year: optionalInt,
  perfumers: stringList,
  concentration: optionalText,
  family: z.string().trim().min(1),
  secondary_family: optionalText,
  character: stringList,
  seasons: stringList,
  times_of_day: stringList,
  top_notes: stringList,
  heart_notes: stringList,
  base_notes: stringList,
  notes: stringList,
  description: z.string().trim().min(1),
  popularity_rank: optionalInt,
  url: z.url(),
});
export type ScentoPerfume = z.output<typeof scentoPerfumeSchema>;

const listFromCsv = z
  .string()
  .nullish()
  .transform((value) =>
    (value ?? '')
      .split(';')
      .map((item) => item.trim())
      .filter(Boolean),
  );

export const scentoHouseSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  country: optionalText,
  founded: optionalInt,
  type: optionalText,
  portrait: optionalText,
  url: optionalText,
});
export type ScentoHouse = z.output<typeof scentoHouseSchema>;

export const scentoMaterialSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  aliases: listFromCsv,
  material_family: optionalText,
  origin: optionalText,
  smell: optionalText,
  url: optionalText,
});
export type ScentoMaterial = z.output<typeof scentoMaterialSchema>;

export interface ScentoDataset {
  version: string;
  perfumes: ScentoPerfume[];
  houses: ScentoHouse[];
  materials: ScentoMaterial[];
  rejected: { file: string; line: number; reason: string }[];
}
