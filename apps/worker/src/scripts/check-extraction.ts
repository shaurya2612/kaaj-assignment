/** Runs the post-extraction checks (D-044, D-047) and prints every flagged rule as a reviewer would read it. */
import type { Policy } from '@lender-match/core';
import type { CatalogContext } from '@lender-match/db';
import { applyVerdicts, rulePhrases, runChecks, verifyRules, type ExtractionClient, type PageText } from '@lender-match/ingestion';

export async function checkAndPrint(client: ExtractionClient, policy: Policy, ctx: CatalogContext, model: string, pages: readonly PageText[]): Promise<Policy> {
  const t0 = performance.now();
  const coded = runChecks(policy, { ...ctx, pages });
  const verdicts = await verifyRules(client, model, coded, ctx.vocabulary);
  const checked = applyVerdicts(coded, verdicts);
  printChecks(checked, ctx, `${((performance.now() - t0) / 1000).toFixed(1)} s · ${verdicts.filter((v) => !v.agrees).length} rule(s) read differently`);
  return checked;
}

export function printChecks(checked: Policy, ctx: Pick<CatalogContext, 'vocabulary'>, summary: string): void {
  const phrases = rulePhrases(checked, ctx.vocabulary);
  const flagged = checked.rules.map((r, i) => ({ r, phrase: phrases[i]! })).filter(({ r }) => r.flags.length);
  const uncovered = checked.unmapped.filter((u) => u.category === 'uncovered');
  console.log(`\nChecks: ${summary} · ${flagged.length} rule(s) flagged · ${uncovered.length} passage(s) nothing quotes`);
  for (const { r, phrase } of flagged) {
    console.log(`  • ${phrase}\n    quote: "${r.source?.quote}"`);
    for (const f of r.flags) console.log(`    [${f.code}] ${f.message}`);
  }
  for (const u of uncovered) console.log(`  ? p${u.source.page}: "${u.source.quote}"`);
}
