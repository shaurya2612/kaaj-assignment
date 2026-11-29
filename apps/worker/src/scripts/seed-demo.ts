/**
 * Adds three made-up businesses, each with a loan request checked against every published lender (D-091).
 * Usage: pnpm seed:demo (also run by pnpm db:seed). Needs only Postgres; Hatchet isn't used.
 */
import { createDb } from '@lender-match/db';
import { seedDemoBusinesses } from '@lender-match/workflows/demo';

const { db, close } = createDb();
try {
  for (const r of await seedDemoBusinesses(db)) {
    if (r.outcome === 'exists') {
      console.log(`${r.name}: already there, left as it is.`);
      continue;
    }
    const tally = Object.values(r.byLender).reduce<Record<string, number>>((t, s) => ({ ...t, [s]: (t[s] ?? 0) + 1 }), {});
    console.log(`${r.name}: checked ${Object.keys(r.byLender).length} lenders (${Object.entries(tally).map(([s, n]) => `${n} ${s.replace('_', ' ')}`).join(', ')}).`);
  }
} finally {
  await close();
}
