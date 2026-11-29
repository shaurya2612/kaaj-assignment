/** Postgres enums, built from the arrays in @lender-match/core so the two can't drift apart. */
import {
  APPLICATION_STATUSES,
  CLAUSE_CATEGORIES,
  CLAUSE_KINDS,
  ENRICHMENT_SOURCES,
  EXTRACTION_STATUSES,
  FIELD_SCOPES,
  FIELD_STATUSES,
  FIELD_TIERS,
  FIELD_VALUE_OWNERS,
  FIELD_VALUE_SOURCES,
  INPUT_TYPES,
  MATCH_RESULT_STATUSES,
  OPERATORS,
  POLICY_VERSION_STATUSES,
  REVIEW_STATUSES,
  SEVERITIES,
  TAXONOMY_KINDS,
  TERM_SOURCES,
  UNDERWRITING_RUN_KINDS,
  UNDERWRITING_RUN_STATUSES,
  UNMAPPED_RESOLUTIONS,
  WHEN_MISSING,
} from '@lender-match/core';
import { pgEnum } from 'drizzle-orm/pg-core';

export const operatorEnum = pgEnum('rule_operator', OPERATORS);
export const severityEnum = pgEnum('rule_severity', SEVERITIES);
export const whenMissingEnum = pgEnum('when_missing', WHEN_MISSING);
export const reviewStatusEnum = pgEnum('review_status', REVIEW_STATUSES);
export const policyVersionStatusEnum = pgEnum('policy_version_status', POLICY_VERSION_STATUSES);
export const extractionStatusEnum = pgEnum('extraction_status', EXTRACTION_STATUSES);
export const unmappedResolutionEnum = pgEnum('unmapped_resolution', UNMAPPED_RESOLUTIONS);
export const fieldTierEnum = pgEnum('field_tier', FIELD_TIERS);
export const fieldStatusEnum = pgEnum('field_status', FIELD_STATUSES);
export const fieldScopeEnum = pgEnum('field_scope', FIELD_SCOPES);
export const inputTypeEnum = pgEnum('input_type', INPUT_TYPES);
export const enrichmentSourceEnum = pgEnum('enrichment_source', ENRICHMENT_SOURCES);
export const clauseCategoryEnum = pgEnum('clause_category', CLAUSE_CATEGORIES);
export const clauseKindEnum = pgEnum('clause_kind', CLAUSE_KINDS);
export const taxonomyKindEnum = pgEnum('taxonomy_kind', TAXONOMY_KINDS);
export const termSourceEnum = pgEnum('term_source', TERM_SOURCES);
export const applicationStatusEnum = pgEnum('application_status', APPLICATION_STATUSES);
export const fieldValueOwnerEnum = pgEnum('field_value_owner', FIELD_VALUE_OWNERS);
export const fieldValueSourceEnum = pgEnum('field_value_source', FIELD_VALUE_SOURCES);
export const underwritingRunKindEnum = pgEnum('underwriting_run_kind', UNDERWRITING_RUN_KINDS);
export const underwritingRunStatusEnum = pgEnum('underwriting_run_status', UNDERWRITING_RUN_STATUSES);
export const matchResultStatusEnum = pgEnum('match_result_status', MATCH_RESULT_STATUSES);
