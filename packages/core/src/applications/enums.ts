/** Enumerations for businesses, loan applications, underwriting runs, and stored match results. */

export const APPLICATION_STATUSES = ['draft', 'submitted', 'withdrawn'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const FIELD_VALUE_OWNERS = ['business', 'application'] as const;
export type FieldValueOwner = (typeof FIELD_VALUE_OWNERS)[number];

export const FIELD_VALUE_SOURCES = ['applicant', 'follow_up'] as const;
export type FieldValueSource = (typeof FIELD_VALUE_SOURCES)[number];

export const UNDERWRITING_RUN_KINDS = ['submit', 'follow_up', 'recheck'] as const;
export type UnderwritingRunKind = (typeof UNDERWRITING_RUN_KINDS)[number];

export const UNDERWRITING_RUN_STATUSES = [
  'queued',
  'validating',
  'evaluating',
  'completed',
  'failed',
  'cancelled',
] as const;
export type UnderwritingRunStatus = (typeof UNDERWRITING_RUN_STATUSES)[number];

export const MATCH_RESULT_STATUSES = ['eligible', 'needs_info', 'ineligible', 'error'] as const;
export type MatchResultStatus = (typeof MATCH_RESULT_STATUSES)[number];
