/**
 * Checking and saving a reviewer's new question (D-039, D-055, D-056): catalog clashes, the fixed
 * fair-lending list, then the model review against what the question is for. A refused question
 * isn't saved; a saved one is provisional in its draft. Shared by the sentence and draft routes.
 */
import { checkFieldCatalog, FieldDefinition, protectedTermIn } from '@lender-match/core';
import { ConflictError, createCatalogRepo, type VersionView } from '@lender-match/db';
import type { FastifyBaseLogger } from 'fastify';
import type { ApiDeps } from '../deps';
import { ValidationError } from '../errors';

/** What the question is for: the lender's sentence, or the reviewer's note on where a rule comes from. */
export type QuestionPurpose = { sentence: string; reason: string | null };
export type QuestionBody = { field: Record<string, unknown>; useAnyway: boolean };

export async function addQuestion(deps: ApiDeps, view: VersionView, purpose: QuestionPurpose, body: QuestionBody, log: FastifyBaseLogger) {
  if (view.status !== 'draft') throw new ConflictError('not_draft', `version ${view.versionNo} is ${view.status}`);
  const catalog = createCatalogRepo(deps.db);
  const parsed = FieldDefinition.safeParse({ ...body.field, tier: 'extended', createdFromDocumentId: view.sourceDocumentId ?? null });
  if (!parsed.success) throw ValidationError.fromZod(parsed.error, 'body.field');
  const field = parsed.data;
  const problems = checkFieldCatalog([...(await catalog.allFields()), field]).filter((p) => p.includes(`"${field.key}"`));
  if (problems.length) throw new ValidationError(problems.map((message) => ({ path: 'body.field', message })));

  const term = protectedTermIn(field);
  const review = term
    ? { verdict: 'fair_lending' as const, reason: `The question touches ${term}, a characteristic lenders may not decide on.`, duplicateOf: null, suggestion: null }
    : await deps.fieldReviewer.review({ ...purpose, field });
  const refused = review.verdict === 'irrelevant' || review.verdict === 'fair_lending' || (review.verdict === 'duplicate' && !body.useAnyway);
  if (refused) return { created: false as const, body: { field: null, review } };

  const saved = await catalog.createField(field, view.id);
  await deps.fieldReviewer.saved().catch((err: unknown) => log.warn({ err }, 'embedding the new field failed; search will pick it up later'));
  return { created: true as const, body: { field: saved, review } };
}
