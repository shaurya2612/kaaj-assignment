/** Underwriting run, match result, and follow-up API shapes for the business portal. */
import type { CriterionResult, InfoNote, PendingProgram, ProgramRef, UnmappedNote } from '@lender-match/core';
import type { Field } from './api-types';

export type UnderwritingStatus = 'queued' | 'validating' | 'evaluating' | 'completed' | 'failed' | 'cancelled';
export type MatchResultStatus = 'eligible' | 'needs_info' | 'ineligible' | 'error';

export type UnderwritingRun = {
  id: string;
  applicationId: string;
  kind: 'submit' | 'follow_up' | 'recheck';
  status: UnderwritingStatus;
  totalLenders: number;
  completedLenders: number;
  asOf: string;
  hatchetRunId: string | null;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
};

export type EarlierResult = {
  runId: string;
  runKind: UnderwritingRun['kind'];
  runAsOf: string;
  policyVersionId: string;
  policyPublishedAt: string | null;
  status: MatchResultStatus;
  eligible: boolean;
  summary: string;
  bestConfirmed: ProgramRef | null;
  pendingBetter: PendingProgram | null;
  fitScore: number;
  provisional: boolean;
  createdAt: string;
};

export type LenderResult = {
  id: string;
  runId: string;
  lenderId: string;
  lenderName: string;
  lenderSlug: string;
  policyVersionId: string;
  status: MatchResultStatus;
  eligible: boolean;
  summary: string;
  bestConfirmed: ProgramRef | null;
  pendingBetter: PendingProgram | null;
  fitScore: number;
  provisional: boolean;
  criteria: CriterionResult[];
  missingFields: string[];
  alsoAsks: InfoNote[];
  alsoNoted: UnmappedNote[];
  carriedFromVersionId: string | null;
  error: string | null;
  runKind: UnderwritingRun['kind'];
  runAsOf: string;
  policyPublishedAt: string | null;
  updatedAfterPolicyChange: boolean;
  earlierResults: EarlierResult[];
};

export type NextQuestionItem = {
  field: string;
  score: number;
  lendersAffected: number;
  lenderIds: string[];
  reason: string;
  definition: Field | null;
};

export type ApplicationResults = {
  applicationId: string;
  businessId: string;
  status: 'draft' | 'submitted' | 'withdrawn';
  latestRun: UnderwritingRun | null;
  /** A check that hasn't finished yet; `results` are from the last finished check meanwhile (D-086). */
  checking: { runId: string; status: UnderwritingStatus; completedLenders: number; totalLenders: number } | null;
  /** Field keys answered differently since the check the results came from (D-086). */
  answersChangedSinceCheck: string[];
  results: LenderResult[];
  nextQuestions: NextQuestionItem[];
};

export type LenderFollowUpResponse = {
  lenderId: string;
  lenderName: string;
  questions: { field: string; unlocksProgram: string; unlocksRank: number; hard: boolean; definition: Field | null }[];
};

/** The business page's questions worth answering, across its open loan requests (D-094). */
export type BusinessQuestions = {
  businessId: string;
  checkedRequests: number;
  checking: boolean;
  questions: { field: string; score: number; lendersAffected: number; requests: number; reason: string; definition: Field | null }[];
};

export type SavedBusinessAnswers = {
  savedKeys: string[];
  affectedLenderIds: string[];
  rechecked: { applicationId: string; runId: string }[];
  skipped: string[];
};
