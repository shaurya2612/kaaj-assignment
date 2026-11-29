/**
 * Adds the demo businesses with a submitted loan request each, checked against every published
 * lender by the real `underwrite` steps run in this process (D-091). Safe to run repeatedly:
 * a business whose name already exists is left alone.
 */
import {
  createApplicationRepo,
  createBusinessRepo,
  createMatchResultRepo,
  createRunRepo,
  markApplicationSubmitted,
  type Database,
} from '@lender-match/db';
import { createUnderwriteDeps } from '../underwrite/create-deps';
import { runUnderwriteInline } from '../underwrite/run-inline';
import { DEMO_BUSINESSES, type DemoBusiness } from './demo-businesses';

export type DemoSeedResult =
  | { name: string; outcome: 'exists' }
  | { name: string; outcome: 'created'; applicationId: string; byLender: Record<string, string> };

export async function seedDemoBusinesses(db: Database, demos: readonly DemoBusiness[] = DEMO_BUSINESSES): Promise<DemoSeedResult[]> {
  const deps = createUnderwriteDeps(db);
  const results: DemoSeedResult[] = [];
  const existingNames = new Set((await createBusinessRepo(db).list()).map((b) => b.name));
  for (const demo of demos) {
    if (existingNames.has(demo.name)) {
      results.push({ name: demo.name, outcome: 'exists' });
      continue;
    }
    const business = await createBusinessRepo(db).create({ name: demo.name, answers: demo.profile });
    const app = await createApplicationRepo(db).create(business.id, { set: demo.deal });
    await markApplicationSubmitted(db, app.id);
    const run = await createRunRepo(db).create({ applicationId: app.id, kind: 'submit' });
    await runUnderwriteInline(deps, { runId: run.id, applicationId: app.id });

    const rows = await createMatchResultRepo(db).listByRun(run.id);
    const byLender = Object.fromEntries(rows.map((r) => [r.lenderSlug, r.result.status]));
    results.push({ name: demo.name, outcome: 'created', applicationId: app.id, byLender });
  }
  return results;
}
