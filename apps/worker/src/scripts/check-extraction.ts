/** Runs the post-extraction checks (D-044) and prints every flagged rule as a reviewer would read it. */
import type { Policy } from '@lender-match/core';
import type { CatalogContext } from '@lender-match/db';
import { applyVerdicts, checkOptions, rulePhrases, verifyRules, type ExtractionClient } from '@lender-match/ingestion';

export async function checkAndPrint(client: ExtractionClient, policy: Policy, ctx: CatalogContext, model: string): Promise<Policy> {
  const t0 = performance.now();
  const optionChecked = checkOptions(policy, ctx.optionsOf);
  const verdicts = await verifyRules(client, model, optionChecked, ctx.vocabulary);
  const checked = applyVerdicts(optionChecked, verdicts);
  const phrases = rulePhrases(checked, ctx.vocabulary);
  const flagged = checked.rules.map((r, i) => ({ r, phrase: phrases[i]! })).filter(({ r }) => r.flags.length);
  console.log(`\nChecks: ${((performance.now() - t0) / 1000).toFixed(1)} s · ${verdicts.filter((v) => !v.agrees).length} rule(s) read differently · ${flagged.length} rule(s) flagged in total`);
  for (const { r, phrase } of flagged) {
    console.log(`  • ${phrase}\n    quote: "${r.source?.quote}"`);
    for (const f of r.flags) console.log(`    [${f.code}] ${f.message}`);
  }
  return checked;
}
