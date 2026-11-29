/** Check rules: compare one field and pass or fail. Their severity is `hard` or `soft` (D-026, D-029). */
import { z } from 'zod';
import { FieldKey } from '../fields/field-definition';
import { LookupTable } from './lookup-table';
import { RuleCommon } from './rule-parts';

const CodeOrNumber = z.union([z.string().min(1), z.number()]);
const check = <Op extends string, V extends z.ZodType>(operator: Op, value: V) =>
  z.object({ ...RuleCommon, operator: z.literal(operator), field: FieldKey, value });

export const MinRule = check('min', z.number());
export const MaxRule = check('max', z.number());
export const BetweenRule = check(
  'between',
  z.tuple([z.number(), z.number()]).refine(([lo, hi]) => lo <= hi, 'the lower bound must not exceed the upper bound'),
);
export const InRule = check('in', z.array(CodeOrNumber).min(1));
export const NotInRule = check('not_in', z.array(CodeOrNumber).min(1));
export const IsTrueRule = check('is_true', z.null().default(null));
export const IsFalseRule = check('is_false', z.null().default(null));
export const LookupRule = check('lookup', LookupTable);

export const CHECK_RULES = [MinRule, MaxRule, BetweenRule, InRule, NotInRule, IsTrueRule, IsFalseRule, LookupRule] as const;
