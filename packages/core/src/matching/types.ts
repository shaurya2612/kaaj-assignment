/** Matching output schemas and pure engine input types (D-009, D-018, D-078). */
import { z } from 'zod';
import { OPERATORS, SEVERITIES } from '../enums';
import type { FieldDefinition } from '../fields/field-definition';
import type { EquipmentType, Industry } from '../fields/taxonomy';
import type { CompiledJsonLogic } from '../jsonlogic/evaluate';
import type { JsonLogic } from '../jsonlogic/schema';
import type { Policy } from '../policy/policy';
import { SourceRef } from '../policy/rule-parts';
import type { TaxonomyIndex } from './compile';

export const MatchStatus = z.enum(['eligible', 'needs_info', 'ineligible']);
export type MatchStatus = z.output<typeof MatchStatus>;

export const CriterionOutcome = z.enum(['pass', 'fail', 'unknown', 'not_applicable', 'info']);
export type CriterionOutcome = z.output<typeof CriterionOutcome>;

export const ProgramRef = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  rank: z.number().int().min(1),
  rateNote: z.string().nullable(),
});
export type ProgramRef = z.output<typeof ProgramRef>;

export const PendingProgram = ProgramRef.extend({
  missingFields: z.array(z.string().min(1)),
});
export type PendingProgram = z.output<typeof PendingProgram>;

export const CriterionResult = z.object({
  program: z.string().nullable(),
  field: z.string().nullable(),
  operator: z.enum(OPERATORS),
  severity: z.enum(SEVERITIES),
  outcome: CriterionOutcome,
  message: z.string().min(1),
  actual: z.unknown().optional(),
  limit: z.unknown().optional(),
  headroom: z.number().min(0).max(1).nullable().default(null),
  missingFields: z.array(z.string().min(1)).default([]),
  source: SourceRef.nullable().default(null),
});
export type CriterionResult = z.output<typeof CriterionResult>;

export const InfoNote = z.object({
  kind: z.enum(['doc_requirement', 'pricing', 'manual_check']),
  message: z.string().min(1),
  source: SourceRef.nullable().default(null),
});
export type InfoNote = z.output<typeof InfoNote>;

export const UnmappedNote = z.object({
  quote: z.string().min(1),
  page: z.number().int().min(1),
  reason: z.string().min(1),
});
export type UnmappedNote = z.output<typeof UnmappedNote>;

export const LenderMatch = z.object({
  lenderId: z.string().min(1),
  lenderName: z.string().min(1),
  policyVersionId: z.string().min(1),
  status: MatchStatus,
  eligible: z.boolean(),
  summary: z.string().min(1),
  bestConfirmed: ProgramRef.nullable(),
  pendingBetter: PendingProgram.nullable(),
  fitScore: z.number().int().min(0).max(100),
  provisional: z.boolean(),
  criteria: z.array(CriterionResult),
  missingFields: z.array(z.string().min(1)),
  alsoAsks: z.array(InfoNote),
  alsoNoted: z.array(UnmappedNote),
});
export type LenderMatch = z.output<typeof LenderMatch>;

export type FeatureMap = Readonly<Record<string, unknown>>;

export type TaxonomyCatalog = {
  industries: readonly Industry[];
  equipmentTypes: readonly EquipmentType[];
};

export type EvaluatePolicyInput = {
  lenderId: string;
  policyVersionId: string;
  policy: Policy;
  answers: FeatureMap;
  features?: FeatureMap;
  nested?: Record<string, unknown>;
  compiled?: ReadonlyMap<JsonLogic, CompiledJsonLogic>;
  taxonomyIndex?: TaxonomyIndex;
  asOf: string | Date;
  taxonomy: TaxonomyCatalog;
  catalog: readonly FieldDefinition[];
};
