/** Typed application domain models mapped from the grouped field catalog. */
import { z } from 'zod';
import { CriterionResult, InfoNote, PendingProgram, ProgramRef, UnmappedNote } from '../matching/types';
import { MATCH_RESULT_STATUSES } from './enums';

export const GroupedAnswers = z.object({
  business: z.record(z.string(), z.unknown()).default({}),
  guarantor: z.record(z.string(), z.unknown()).default({}),
  credit: z.record(z.string(), z.unknown()).default({}),
  loan: z.record(z.string(), z.unknown()).default({}),
  equipment: z.record(z.string(), z.unknown()).default({}),
  extended: z.record(z.string(), z.unknown()).default({}),
});
export type GroupedAnswers = z.output<typeof GroupedAnswers>;

const extra = z.record(z.string(), z.unknown()).default({});

export const BusinessProfile = z.object({
  industry: z.string().nullable().default(null),
  state: z.string().nullable().default(null),
  startDate: z.string().nullable().default(null),
  annualRevenue: z.number().nullable().default(null),
  extra,
});
export type BusinessProfile = z.output<typeof BusinessProfile>;

export const Guarantor = z.object({
  fico: z.number().nullable().default(null),
  hasBankruptcy: z.boolean().nullable().default(null),
  bankruptcyDischargeDate: z.string().nullable().default(null),
  hasJudgments: z.boolean().nullable().default(null),
  hasForeclosures: z.boolean().nullable().default(null),
  hasRepossessions: z.boolean().nullable().default(null),
  hasTaxLiens: z.boolean().nullable().default(null),
  hasCollectionsLast3y: z.boolean().nullable().default(null),
  isUsCitizen: z.boolean().nullable().default(null),
  extra,
});
export type Guarantor = z.output<typeof Guarantor>;

export const BusinessCredit = z.object({
  paynet: z.number().nullable().default(null),
  largestComparableCredit: z.number().nullable().default(null),
  recentContractCount: z.number().nullable().default(null),
  extra,
});
export type BusinessCredit = z.output<typeof BusinessCredit>;

export const LoanRequest = z.object({
  hasGuarantor: z.boolean().nullable().default(null),
  amount: z.number().nullable().default(null),
  termMonths: z.number().nullable().default(null),
  isSaleLeaseback: z.boolean().nullable().default(null),
  equipmentType: z.string().nullable().default(null),
  equipmentYear: z.number().nullable().default(null),
  isPrivateParty: z.boolean().nullable().default(null),
  extra,
});
export type LoanRequest = z.output<typeof LoanRequest>;

export const MatchResult = z.object({
  lenderId: z.string().min(1),
  lenderName: z.string().min(1),
  policyVersionId: z.string().min(1),
  status: z.enum(MATCH_RESULT_STATUSES),
  eligible: z.boolean(),
  summary: z.string().min(1),
  bestConfirmed: ProgramRef.nullable().default(null),
  pendingBetter: PendingProgram.nullable().default(null),
  fitScore: z.number().int().min(0).max(100),
  provisional: z.boolean(),
  criteria: z.array(CriterionResult).default([]),
  missingFields: z.array(z.string().min(1)).default([]),
  alsoAsks: z.array(InfoNote).default([]),
  alsoNoted: z.array(UnmappedNote).default([]),
  carriedFromVersionId: z.string().uuid().nullable().default(null),
  error: z.string().nullable().default(null),
});
export type MatchResult = z.output<typeof MatchResult>;
