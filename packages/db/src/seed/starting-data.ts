/**
 * Reads and validates the starting field catalog and taxonomies in packages/db/seed-data (D-022).
 * Every entry lists the guideline quotes it comes from; those are checked by trace.ts and are not
 * stored in the database.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  checkFieldCatalog,
  checkTaxonomy,
  EquipmentType,
  FieldDefinition,
  Industry,
} from '@lender-match/core';
import { z } from 'zod';

export const SEED_DATA_DIR = fileURLToPath(new URL('../../seed-data', import.meta.url));

/** A quote from one of the guideline files in `.data/lender_guidelines/`. */
export const SourceQuote = z.object({
  file: z.string().regex(/^[a-z0-9_]+\.md$/, 'a guideline file name, e.g. "stearns_bank.md"'),
  quote: z.string().min(1),
});
export type SourceQuote = z.output<typeof SourceQuote>;

export type Sourced<T> = { value: T; sources: SourceQuote[] };

export type StartingData = {
  fields: Sourced<FieldDefinition>[];
  industries: Sourced<Industry>[];
  equipmentTypes: Sourced<EquipmentType>[];
};

/** Splits `sources` off each entry and parses the rest with the core schema. */
function parseSourced<T>(raw: unknown, schema: z.ZodType<T>, file: string, minSources: number): Sourced<T>[] {
  if (!Array.isArray(raw)) throw new Error(`${file}: expected a JSON array`);
  return raw.map((entry: Record<string, unknown>, i) => {
    const { sources, ...rest } = entry;
    const where = `${file}[${i}] (${String(rest.key ?? rest.code)})`;
    const parsedSources = z.array(SourceQuote).min(minSources).safeParse(sources ?? []);
    if (!parsedSources.success) throw new Error(`${where} sources: ${z.prettifyError(parsedSources.error)}`);
    const value = schema.safeParse(rest);
    if (!value.success) throw new Error(`${where}: ${z.prettifyError(value.error)}`);
    return { value: value.data, sources: parsedSources.data };
  });
}

/** Parses the JSON objects and checks them as a whole. Throws with every problem found. */
export function parseStartingData(raw: { fields: unknown; industries: unknown; equipmentTypes: unknown }): StartingData {
  const data: StartingData = {
    // Fields must trace to a lender line; taxonomy grouping nodes ("trucks") may have none.
    fields: parseSourced(raw.fields, FieldDefinition, 'field-definitions.json', 1),
    industries: parseSourced(raw.industries, Industry, 'industries.json', 0),
    equipmentTypes: parseSourced(raw.equipmentTypes, EquipmentType, 'equipment-types.json', 0),
  };
  const problems = [
    ...checkFieldCatalog(data.fields.map((f) => f.value)),
    ...checkTaxonomy(data.industries.map((n) => n.value)).map((p) => `industries: ${p}`),
    ...checkTaxonomy(data.equipmentTypes.map((n) => n.value)).map((p) => `equipment types: ${p}`),
  ];
  if (problems.length) throw new Error(`Invalid starting data:\n- ${problems.join('\n- ')}`);
  return data;
}

/** Reads the three JSON files from `dir` (default: packages/db/seed-data). */
export function loadStartingData(dir = SEED_DATA_DIR): StartingData {
  const read = (name: string): unknown => JSON.parse(readFileSync(`${dir}/${name}`, 'utf8'));
  return parseStartingData({
    fields: read('field-definitions.json'),
    industries: read('industries.json'),
    equipmentTypes: read('equipment-types.json'),
  });
}
