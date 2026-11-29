/**
 * A policy rule (D-009, D-011, D-026, D-029): one check, document requirement, pricing note or
 * manual check, traced back to the lender document it came from.
 */
import { z } from 'zod';
import { OPERATOR_SEVERITY, type Severity } from '../enums';
import { ACTION_RULES } from './rule-actions';
import { CHECK_RULES } from './rule-checks';

export { RuleFlag, RuleTerm, SourceRef } from './rule-parts';
export { LookupTable } from './lookup-table';

const CHECK_SEVERITIES: readonly Severity[] = ['hard', 'soft'];

export const Rule = z.discriminatedUnion('operator', [...CHECK_RULES, ...ACTION_RULES]).superRefine((rule, ctx) => {
  const required = OPERATOR_SEVERITY[rule.operator];
  if (required && rule.severity !== required) {
    ctx.addIssue({
      code: 'custom',
      path: ['severity'],
      message: `"${rule.operator}" rules must have severity "${required}"`,
    });
  }
  if (!required && !CHECK_SEVERITIES.includes(rule.severity)) {
    ctx.addIssue({
      code: 'custom',
      path: ['severity'],
      message: `"${rule.operator}" is a check, so its severity must be "hard" or "soft"`,
    });
  }
  // Every code in an in / not_in value must have lender wording behind it, and vice versa (D-043).
  if (rule.terms.length && (rule.operator === 'in' || rule.operator === 'not_in')) {
    const fromTerms = new Set(rule.terms.flatMap((t) => t.codes).map(String));
    const values = new Set(rule.value.map(String));
    if (fromTerms.size !== values.size || [...values].some((v) => !fromTerms.has(v))) {
      ctx.addIssue({ code: 'custom', path: ['terms'], message: 'the codes in terms must equal the codes in value' });
    }
  }
});
export type Rule = z.output<typeof Rule>;
export type RuleInput = z.input<typeof Rule>;
