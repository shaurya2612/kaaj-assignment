/**
 * Validates a rule a reviewer wrote or edited and gives it fresh check flags (D-050): the core schema
 * first, then its field must be in the catalog (the database requires it), then the code checks run
 * against the version's other rules and its document's page text. A rule a reviewer added without a
 * sentence from the PDF says where it comes from instead, so it isn't flagged for having no quote (D-059).
 */
import { Rule } from '@lender-match/core';
import { loadCatalogContext, loadVersion, toPortablePolicy, type VersionView } from '@lender-match/db';
import { recheckRule } from '@lender-match/ingestion';
import type { ApiDeps } from '../deps';
import { ValidationError } from '../errors';

export function parseRule(body: unknown, prefix = 'body'): Rule {
  const parsed = Rule.safeParse(body);
  if (!parsed.success) throw ValidationError.fromZod(parsed.error, prefix);
  return parsed.data;
}

/** `ruleId` is the rule being replaced, or null for a new one; `reviewerSource` is set for a reviewer-added rule. */
export async function checkedRule(
  deps: ApiDeps,
  view: VersionView,
  rule: Rule,
  ruleId: string | null,
  { prefix = 'body', reviewerSource = null }: { prefix?: string; reviewerSource?: string | null } = {},
): Promise<Rule> {
  const ctx = await loadCatalogContext(deps.db, view.id); // the draft's own new questions count (D-056)
  if (rule.field && !ctx.vocabulary.field(rule.field)) {
    throw new ValidationError([{ path: `${prefix}.field`, message: `"${rule.field}" isn't a field in the catalog; add it first` }]);
  }
  const pages = view.sourceDocumentId ? await deps.documents.repo.findPages(view.sourceDocumentId) : null;
  const policy = toPortablePolicy(view);
  const index = ruleId ? view.rules.findIndex((r) => r.id === ruleId) : policy.rules.length;
  const sourced = reviewerSource ?? (ruleId ? view.rules.find((r) => r.id === ruleId)?.reviewerSource : null);
  const flags = recheckRule(policy, index, rule, { ...ctx, pages: pages ?? [] });
  return { ...rule, flags: sourced && !rule.source ? flags.filter((f) => f.code !== 'no_source') : flags };
}

export const versionView = (deps: ApiDeps, id: string) => loadVersion(deps.db, id);
