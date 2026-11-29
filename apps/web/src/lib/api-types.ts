/** Shapes the review screens read from the API (D-050). Rules use the core rule shape plus a row id. */
import type { FieldDefinition, PolicyDiff, Rule } from '@lender-match/core';

export type ReviewStatus = Rule['reviewStatus'];
/**
 * `original` is the rule as read from the policy, kept once a reviewer changes it (D-054);
 * `reviewerSource` says where a rule a reviewer added without a PDF sentence comes from (D-059).
 */
export type ReviewRule = Rule & { id: string; original: Rule | null; reviewerSource?: string | null };

export type Program = {
  id: string;
  key: string;
  name: string;
  rank: number;
  appliesWhen: unknown;
  description: string | null;
  rateNote: string | null;
  source: { page: number; quote: string } | null;
};

export type Clause = {
  id: string;
  category: 'unmapped' | 'not_a_requirement' | 'uncovered';
  source: { page: number; quote: string } | null;
  reason: string | null;
  kind: string | null;
  term: string | null;
  fairLendingConcern: string | null;
  resolution: 'new_field' | 'manual_check' | 'dismissed' | null;
  resolutionNote: string | null;
  resolvedRuleId: string | null;
};

export type ChecklistItem = { field: string; status: 'covered' | 'not_mentioned' | 'ambiguous'; note: string | null };

export type Version = {
  id: string;
  lenderId: string;
  lender: { id: string; name: string; slug: string };
  versionNo: number;
  status: 'draft' | 'published' | 'archived';
  sourceDocumentId: string | null;
  programs: Program[];
  rules: ReviewRule[];
  unmapped: Clause[];
  coreChecklist: ChecklistItem[];
  publishedAt: string | null;
};

/** `provisional`: added while reviewing this draft, shared only once the draft is published (D-056). */
export type Field = FieldDefinition & { status?: 'active' | 'provisional' };
export type TaxonomyEntry = { code: string; label: string; parentCode: string | null; description: string | null };
export type Taxonomy = { industries: TaxonomyEntry[]; equipmentTypes: TaxonomyEntry[] };

export type Resolution =
  | { resolution: 'dismissed'; note: string }
  | { resolution: 'manual_check'; note?: string | null }
  | { resolution: 'new_field'; rule: Record<string, unknown>; note?: string | null };

/** The check on a reviewer's new question (D-055). */
export type FieldReview = {
  verdict: 'ok' | 'duplicate' | 'irrelevant' | 'fair_lending';
  reason: string;
  duplicateOf: { key: string; label: string; question: string } | null;
  suggestion: { label: string; question: string } | null;
};

/** One version in a lender's history. */
export type VersionSummary = {
  id: string;
  versionNo: number;
  status: Version['status'];
  changeNote: string | null;
  sourceDocumentId: string | null;
  publishedAt: string | null;
  createdAt: string;
};
export type LenderSummary = { id: string; slug: string; name: string; publishedVersion: VersionSummary | null; versions: VersionSummary[] };

export type VersionDiff = { publishedVersionId: string | null; diff: PolicyDiff | null };
