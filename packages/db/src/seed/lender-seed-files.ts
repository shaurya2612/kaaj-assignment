/** Reading and writing the lender seed files, one per lender, in `seed-data/lenders/` (D-063). */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LenderSeed } from './lender-seed';
import { SEED_DATA_DIR } from './starting-data';

export const LENDER_SEED_DIR = join(SEED_DATA_DIR, 'lenders');

/** Every lender seed, in file-name order; a file that doesn't parse stops the load with its name. */
export function readLenderSeeds(dir = LENDER_SEED_DIR): LenderSeed[] {
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return [];
  }
  return files.map((f) => {
    const parsed = LenderSeed.safeParse(JSON.parse(readFileSync(join(dir, f), 'utf8')));
    if (!parsed.success) throw new Error(`${f} isn't a valid lender seed: ${parsed.error.message}`);
    return parsed.data;
  });
}

/** Writes one lender's seed as `<slug>.json`, returning its path. */
export function writeLenderSeed(seed: LenderSeed, dir = LENDER_SEED_DIR): string {
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${seed.policy.lender.slug}.json`);
  writeFileSync(path, `${JSON.stringify(seed, null, 2)}\n`);
  return path;
}
