/** A field definition as a row, with the normalised label used for exact-match search (D-037). */
import { normalizeTerm, type FieldDefinition } from '@lender-match/core';
import type { fieldDefinitions } from '../schema';

export const fieldRow = (f: FieldDefinition): typeof fieldDefinitions.$inferInsert => ({
  key: f.key,
  label: f.label,
  labelNormalized: normalizeTerm(f.label),
  question: f.question,
  helpText: f.helpText,
  inputType: f.inputType,
  unit: f.unit,
  optionsSource: f.optionsSource,
  options: f.options,
  validation: f.validation,
  tier: f.tier,
  scope: f.scope,
  enrichableFrom: f.enrichableFrom,
  derivedFrom: f.derivedFrom,
  askWhen: f.askWhen,
  createdFromDocumentId: f.createdFromDocumentId,
});
