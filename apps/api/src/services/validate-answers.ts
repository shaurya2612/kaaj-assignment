/** Validates submitted profile or deal field answers against active catalog definitions (D-056). */
import { validateFieldValues, type FieldScope } from '@lender-match/core';
import { createCatalogRepo, type Database } from '@lender-match/db';
import { ValidationError } from '../errors';

export async function validateAnswers(
  db: Database,
  answers: Readonly<Record<string, unknown>>,
  scope?: FieldScope,
  pathPrefix = 'body.answers',
) {
  const catalog = createCatalogRepo(db);
  const [fields, taxonomy] = await Promise.all([catalog.listFormFields(), catalog.taxonomy()]);
  const checked = validateFieldValues(answers, { fields, taxonomy, scope, pathPrefix });
  if (checked.problems.length) throw new ValidationError(checked.problems);
  return { set: checked.set, clear: checked.clear, fields };
}
