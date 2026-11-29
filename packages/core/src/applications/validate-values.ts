/** Validates submitted field answers against active field definitions and taxonomy options. */
import type { FieldScope, FieldTier, InputType } from '../enums';
import type { FieldValidation } from '../fields/field-definition';
import { US_STATES } from '../fields/us-states';
import { parseIsoDate } from '../matching/derive/dates';

export type ValidatableField = {
  key: string;
  inputType: InputType;
  optionsSource: string | null;
  options: { value: string; label: string }[] | null;
  validation: FieldValidation | null;
  tier: FieldTier;
  scope: FieldScope | null;
};

export type ValidateValuesInput = {
  fields: readonly ValidatableField[];
  taxonomy: { industries: readonly { code: string }[]; equipmentTypes: readonly { code: string }[] };
  scope?: FieldScope;
  pathPrefix?: string;
};

export type ValueProblem = { path: string; message: string };
export type ValidatedValues = { set: Record<string, unknown>; clear: string[]; problems: ValueProblem[] };

const STATE_SET = new Set<string>(US_STATES);

function validOptions(field: ValidatableField, taxonomy: ValidateValuesInput['taxonomy']): Set<string> | null {
  if (field.optionsSource === 'us_states') return STATE_SET;
  if (field.optionsSource === 'taxonomy:industry') return new Set(taxonomy.industries.map((i) => i.code));
  if (field.optionsSource === 'taxonomy:equipment') return new Set(taxonomy.equipmentTypes.map((e) => e.code));
  if (field.optionsSource?.startsWith('enum:')) return new Set((field.options ?? []).map((o) => o.value));
  return null;
}

function checkNumber(field: ValidatableField, value: unknown): { value?: number; error?: string } {
  if (typeof value !== 'number' || !Number.isFinite(value)) return { error: 'must be a number' };
  const v = field.validation;
  if (v?.integer && !Number.isInteger(value)) return { error: 'must be a whole number' };
  if (v?.min !== null && v?.min !== undefined && value < v.min) return { error: `must be at least ${v.min}` };
  if (v?.max !== null && v?.max !== undefined && value > v.max) return { error: `must be at most ${v.max}` };
  return { value };
}

function checkValue(field: ValidatableField, raw: unknown, taxonomy: ValidateValuesInput['taxonomy']): { value?: unknown; error?: string } {
  if (field.inputType === 'number' || field.inputType === 'currency' || field.inputType === 'percent') {
    return checkNumber(field, raw);
  }
  if (field.inputType === 'boolean') {
    return typeof raw === 'boolean' ? { value: raw } : { error: 'must be true or false' };
  }
  if (field.inputType === 'date') {
    if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw) || !parseIsoDate(raw)) {
      return { error: 'must be a valid YYYY-MM-DD date' };
    }
    return { value: raw };
  }
  if (field.inputType === 'text') {
    if (typeof raw !== 'string' || !raw.trim()) return { error: 'must be non-empty text' };
    return { value: raw.trim() };
  }
  const allowed = validOptions(field, taxonomy);
  if (field.inputType === 'select') {
    if (typeof raw !== 'string' || (allowed && !allowed.has(raw))) return { error: 'must be a valid option' };
    return { value: raw };
  }
  if (!Array.isArray(raw) || raw.some((item) => typeof item !== 'string' || (allowed && !allowed.has(item)))) {
    return { error: 'must be a list of valid options' };
  }
  return { value: raw };
}

/** Validates a map of field keys to answers, returning values to save, keys to clear, and per-field errors. */
export function validateFieldValues(entries: Readonly<Record<string, unknown>>, input: ValidateValuesInput): ValidatedValues {
  const byKey = new Map(input.fields.map((f) => [f.key, f]));
  const prefix = input.pathPrefix ?? 'body.answers';
  const set: Record<string, unknown> = {};
  const clear: string[] = [];
  const problems: ValueProblem[] = [];

  for (const [key, raw] of Object.entries(entries)) {
    if (raw === undefined) continue;
    const path = `${prefix}.${key}`;
    const field = byKey.get(key);
    if (!field) {
      problems.push({ path, message: `unknown or inactive field "${key}"` });
      continue;
    }
    if (field.tier === 'derived') {
      problems.push({ path, message: 'derived fields are computed automatically' });
      continue;
    }
    if (input.scope && field.scope !== input.scope) {
      problems.push({ path, message: `expected a ${input.scope} field, got ${field.scope}` });
      continue;
    }
    if (raw === null) {
      clear.push(key);
      continue;
    }
    const checked = checkValue(field, raw, input.taxonomy);
    if (checked.error) problems.push({ path, message: checked.error });
    else set[key] = checked.value;
  }
  return { set, clear, problems };
}
