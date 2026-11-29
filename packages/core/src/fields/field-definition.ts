/**
 * The field catalog (D-012): every field a rule can reference. It doubles as the question
 * catalog, because each field carries the text and input type needed to ask for it.
 */
import { z } from 'zod';
import { ENRICHMENT_SOURCES, FIELD_GROUPS, FIELD_SCOPES, FIELD_TIERS, INPUT_TYPES } from '../enums';
import { JsonLogic } from '../jsonlogic';

/** `group.snake_case_name`, e.g. `guarantor.fico`, `equipment.age_years`. */
export const FIELD_KEY_PATTERN = /^(business|deal|guarantor|credit|loan|equipment)\.[a-z][a-z0-9_]*$/;
export const FieldKey = z
  .string()
  .regex(FIELD_KEY_PATTERN, 'must look like "group.snake_case", e.g. "guarantor.fico"');

/** Where a select field's options come from. */
export const OptionsSource = z.union([
  z.literal('taxonomy:industry'),
  z.literal('taxonomy:equipment'),
  z.literal('us_states'),
  z.string().regex(/^enum:[a-z][a-z0-9_]*$/, 'enum sources look like "enum:license_type"'),
]);

export const FieldValidation = z
  .object({
    min: z.number().nullable(),
    max: z.number().nullable(),
    integer: z.boolean().nullable(),
    /** Upper limit relative to the current year, e.g. 1 for a model year (next year's models are sold now). */
    maxFromCurrentYear: z.number().int().nullable(),
  })
  .partial();
export type FieldValidation = z.output<typeof FieldValidation>;

export const FieldDefinition = z
  .object({
    key: FieldKey,
    label: z.string().min(1),
    /** The question as shown to the applicant. Derived fields aren't asked, so this explains them. */
    question: z.string().min(1),
    helpText: z.string().nullable().default(null),
    inputType: z.enum(INPUT_TYPES),
    unit: z.string().nullable().default(null),
    optionsSource: OptionsSource.nullable().default(null),
    /** Allowed values for `enum:` sources. */
    options: z.array(z.object({ value: z.string(), label: z.string() })).nullable().default(null),
    validation: FieldValidation.nullable().default(null),
    tier: z.enum(FIELD_TIERS),
    /** Asked once at sign-up (`profile`) or per loan request (`deal`); null for derived fields (D-030). */
    scope: z.enum(FIELD_SCOPES).nullable().default(null),
    /** Where the value could be fetched instead of asked, once integrations exist (D-030). */
    enrichableFrom: z.array(z.enum(ENRICHMENT_SOURCES)).default([]),
    /** For derived fields: which fields it's computed from and how. Computed in code, not stored rules. */
    derivedFrom: z
      .object({ fields: z.array(FieldKey).min(1), description: z.string().min(1) })
      .nullable()
      .default(null),
    /** Ask only when this condition holds (D-025). Null means always. */
    askWhen: JsonLogic.nullable().default(null),
    /** The lender document that introduced this field, for extended fields created in review. */
    createdFromDocumentId: z.string().uuid().nullable().default(null),
  })
  .superRefine((f, ctx) => {
    const selectLike = f.inputType === 'select' || f.inputType === 'multiselect';
    if (selectLike && !f.optionsSource) {
      ctx.addIssue({ code: 'custom', path: ['optionsSource'], message: 'select fields need an optionsSource' });
    }
    if (!selectLike && f.optionsSource) {
      ctx.addIssue({ code: 'custom', path: ['optionsSource'], message: 'only select fields have an optionsSource' });
    }
    if (f.optionsSource?.startsWith('enum:') && !f.options?.length) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'enum sources need options' });
    }
    if ((f.tier === 'derived') !== (f.derivedFrom !== null)) {
      ctx.addIssue({
        code: 'custom',
        path: ['derivedFrom'],
        message: 'derived fields need derivedFrom, and only derived fields may have it',
      });
    }
    if (f.tier === 'derived' && f.askWhen !== null) {
      ctx.addIssue({ code: 'custom', path: ['askWhen'], message: 'derived fields are never asked' });
    }
    if ((f.tier === 'derived') !== (f.scope === null)) {
      ctx.addIssue({
        code: 'custom',
        path: ['scope'],
        message: 'asked fields need a scope (profile or deal); derived fields have none',
      });
    }
  });
export type FieldDefinition = z.output<typeof FieldDefinition>;
export type FieldDefinitionInput = z.input<typeof FieldDefinition>;

/** The group a field belongs to, from its key prefix. */
export function fieldGroup(key: string): (typeof FIELD_GROUPS)[number] | undefined {
  const prefix = key.split('.')[0];
  return (FIELD_GROUPS as readonly string[]).includes(prefix ?? '')
    ? (prefix as (typeof FIELD_GROUPS)[number])
    : undefined;
}
