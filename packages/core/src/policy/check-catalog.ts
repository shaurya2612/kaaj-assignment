/**
 * Checks a policy against the field catalog and taxonomies: every field it reads exists, each
 * operator suits its field's type, and listed values are real codes. The Zod schema checks shape;
 * this checks meaning. Used when validating extracted drafts and before publishing.
 */
import { INPUT_VALUE_TYPE, type ValueType } from '../enums';
import type { FieldDefinition } from '../fields/field-definition';
import { US_STATES } from '../fields/us-states';
import { unknownVars } from '../jsonlogic';
import type { Policy } from './policy';
import type { Rule } from './rule';

export type CatalogIssue = { path: string; message: string };

export type Catalog = {
  fields: readonly FieldDefinition[];
  industryCodes: readonly string[];
  equipmentCodes: readonly string[];
};

const NUMERIC_OPERATORS = new Set(['min', 'max', 'between', 'lookup']);
const SET_OPERATORS = new Set(['in', 'not_in']);
const BOOLEAN_OPERATORS = new Set(['is_true', 'is_false']);

export function checkPolicyAgainstCatalog(policy: Policy, catalog: Catalog): CatalogIssue[] {
  const issues: CatalogIssue[] = [];
  const fields = new Map(catalog.fields.map((f) => [f.key, f]));
  const known = new Set(fields.keys());

  const checkLogic = (logic: unknown, path: string) => {
    for (const name of unknownVars(logic, known)) {
      issues.push({ path, message: `reads unknown field "${name}"` });
    }
  };

  policy.programs.forEach((program, i) => {
    if (program.appliesWhen !== null) checkLogic(program.appliesWhen, `programs[${i}].appliesWhen`);
  });

  policy.rules.forEach((rule, i) => {
    const at = `rules[${i}]`;
    if (rule.appliesWhen !== null) checkLogic(rule.appliesWhen, `${at}.appliesWhen`);
    if (rule.operator === 'expression') checkLogic(rule.value, `${at}.value`);
    if (rule.field === null) return;

    const field = fields.get(rule.field);
    if (!field) {
      issues.push({ path: `${at}.field`, message: `unknown field "${rule.field}"` });
      return;
    }
    issues.push(...checkOperatorFitsField(rule, field, catalog, fields, at));
  });

  return issues;
}

function checkOperatorFitsField(
  rule: Rule,
  field: FieldDefinition,
  catalog: Catalog,
  fields: Map<string, FieldDefinition>,
  at: string,
): CatalogIssue[] {
  const type: ValueType = INPUT_VALUE_TYPE[field.inputType];
  const issues: CatalogIssue[] = [];
  const mismatch = (expected: string) =>
    issues.push({
      path: `${at}.operator`,
      message: `"${rule.operator}" needs a ${expected} field, but "${field.key}" is ${type}`,
    });

  if (NUMERIC_OPERATORS.has(rule.operator) && type !== 'number') mismatch('number');
  if (BOOLEAN_OPERATORS.has(rule.operator) && type !== 'boolean') mismatch('boolean');
  if (SET_OPERATORS.has(rule.operator)) {
    if (type !== 'code' && type !== 'codes') mismatch('select');
    else if (rule.operator === 'in' || rule.operator === 'not_in') {
      const allowed = allowedCodes(field, catalog);
      if (allowed) {
        rule.value.forEach((code, j) => {
          if (!allowed.has(String(code))) {
            issues.push({
              path: `${at}.value[${j}]`,
              message: `"${code}" isn't a valid option for "${field.key}" (${field.optionsSource})`,
            });
          }
        });
      }
    }
  }

  if (rule.operator === 'lookup') {
    rule.value.dims.forEach((dim, j) => {
      if (!fields.has(dim)) issues.push({ path: `${at}.value.dims[${j}]`, message: `unknown field "${dim}"` });
    });
  }
  return issues;
}

function allowedCodes(field: FieldDefinition, catalog: Catalog): Set<string> | undefined {
  switch (field.optionsSource) {
    case 'taxonomy:industry':
      return new Set(catalog.industryCodes);
    case 'taxonomy:equipment':
      return new Set(catalog.equipmentCodes);
    case 'us_states':
      return new Set(US_STATES);
    default:
      return field.options ? new Set(field.options.map((o) => o.value)) : undefined;
  }
}
