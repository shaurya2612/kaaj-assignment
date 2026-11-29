/** Shared types for the extensible operator registry (D-029). */
import type { Operator } from '../../enums';
import type { FieldDefinition } from '../../fields/field-definition';
import type { Rule } from '../../policy/rule';
import type { FeatureMap, TaxonomyCatalog } from '../types';

export type CheckOperator = Exclude<Operator, 'require_docs' | 'rate_adjustment' | 'manual'>;
export type RuleOf<K extends CheckOperator> = Extract<Rule, { operator: K }>;

export type OperatorOutcome = {
  outcome: 'pass' | 'fail' | 'unknown';
  actual?: unknown;
  limit?: unknown;
  headroom: number | null;
  missingFields?: string[];
  detail?: string;
};

export type OperatorContext = {
  features: FeatureMap;
  taxonomy: TaxonomyCatalog;
  catalog: ReadonlyMap<string, FieldDefinition>;
};

export type OperatorEvaluator<K extends CheckOperator> = (
  rule: RuleOf<K>,
  ctx: OperatorContext,
) => OperatorOutcome;
