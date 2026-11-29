/**
 * A version as the review screen reads it, with contradictions worked out afresh (D-097). Stored flags
 * describe each rule when it was saved, so editing one rule into a clash would leave the other looking
 * fine; finding them on every read flags both, and drops the flag once either is fixed or rejected.
 */
import { CONTRADICTS, contradictionFlags } from '@lender-match/core';
import { loadCatalogContext, loadVersion, toPortablePolicy, type Database } from '@lender-match/db';
import { describeRule } from '@lender-match/ingestion';

/** The earlier, narrower check's flag; replaced by `contradicts`. */
const OLD_CLASH = 'min_above_max';

export async function versionWithContradictions(db: Database, id: string) {
  const view = await loadVersion(db, id);
  const ctx = await loadCatalogContext(db, id);
  const policy = toPortablePolicy(view);
  const found = contradictionFlags(policy, (i) => describeRule(policy, i, ctx.vocabulary));
  return {
    ...view,
    rules: view.rules.map((rule, i) => ({
      ...rule,
      flags: [...rule.flags.filter((f) => f.code !== CONTRADICTS && f.code !== OLD_CLASH), ...found[i]!],
    })),
  };
}
