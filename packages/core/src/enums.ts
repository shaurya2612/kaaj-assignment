/**
 * Enumerations shared by the policy schema, the database (as Postgres enums) and the UI.
 * The database package builds its pgEnums from these arrays, so they can't drift apart.
 */

/** How a rule compares the application against the policy (D-011). */
export const OPERATORS = [
  'min', // field >= value
  'max', // field <= value
  'between', // value[0] <= field <= value[1]
  'in', // field is one of value (taxonomy codes, states, enums)
  'not_in', // field is none of value
  'is_true',
  'is_false',
  'lookup', // field <= the max found in a lookup table (e.g. Citizens term by equipment class and year)
  'expression', // JSONLogic check for anything the typed operators can't express
  'require_docs', // documents required when applies_when holds; never a reject
  'rate_adjustment', // pricing change when applies_when holds; never affects eligibility
  'manual', // shown to an underwriter, never evaluated
] as const;
export type Operator = (typeof OPERATORS)[number];

/**
 * What a rule concludes when the value it needs is missing (D-029). `unknown` is the default
 * (D-016). `pass` suits "no bankruptcy in 7 years" (no bankruptcy date means no bankruptcy);
 * `fail` suits "PayNet required for this tier".
 */
export const WHEN_MISSING = ['unknown', 'pass', 'fail'] as const;
export type WhenMissing = (typeof WHEN_MISSING)[number];

/** What a rule's outcome means (D-009). */
export const SEVERITIES = ['hard', 'soft', 'doc_requirement', 'pricing', 'manual_check'] as const;
export type Severity = (typeof SEVERITIES)[number];

/**
 * Operators that only make sense with one severity. Every other operator is a check, so it must be
 * `hard` or `soft`. Enforced in the Zod schema and by a CHECK constraint in the database.
 */
export const OPERATOR_SEVERITY: Partial<Record<Operator, Severity>> = {
  require_docs: 'doc_requirement',
  rate_adjustment: 'pricing',
  manual: 'manual_check',
};

export const REVIEW_STATUSES = ['pending', 'approved', 'edited', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const POLICY_VERSION_STATUSES = ['draft', 'published', 'archived'] as const;
export type PolicyVersionStatus = (typeof POLICY_VERSION_STATUSES)[number];

export const EXTRACTION_STATUSES = [
  'queued',
  'extracting',
  'validating',
  'pending_review',
  'failed',
] as const;
export type ExtractionStatus = (typeof EXTRACTION_STATUSES)[number];

export const UNMAPPED_RESOLUTIONS = ['new_field', 'manual_check', 'dismissed'] as const;
export type UnmappedResolution = (typeof UNMAPPED_RESOLUTIONS)[number];

/**
 * What an extracted clause that isn't a rule is (D-038, D-043, D-047): an `unmapped` requirement waiting
 * for a code or field, `not_a_requirement` text such as boilerplate, or `uncovered` page text that
 * nothing in the extraction quotes. Only `unmapped` blocks publishing.
 */
export const CLAUSE_CATEGORIES = ['unmapped', 'not_a_requirement', 'uncovered'] as const;
export type ClauseCategory = (typeof CLAUSE_CATEGORIES)[number];

/** Unmapped: what's missing. Not a requirement: what kind of text it is. */
export const UNMAPPED_KINDS = ['field', 'code', 'other'] as const;
export const NOT_REQUIREMENT_KINDS = ['broker_terms', 'boilerplate', 'lender_process', 'other'] as const;
export const CLAUSE_KINDS = ['field', 'code', 'broker_terms', 'boilerplate', 'lender_process', 'other'] as const;
export type ClauseKind = (typeof CLAUSE_KINDS)[number];

/** Core-field checklist status per extraction (D-013). */
export const CHECKLIST_STATUSES = ['covered', 'not_mentioned', 'ambiguous'] as const;
export type ChecklistStatus = (typeof CHECKLIST_STATUSES)[number];

/** The two taxonomies (D-017), and where each searchable wording of a code came from (D-037). */
export const TAXONOMY_KINDS = ['industry', 'equipment'] as const;
export type TaxonomyKind = (typeof TAXONOMY_KINDS)[number];
export const TERM_SOURCES = ['label', 'lender_pdf', 'generated', 'reviewer'] as const;
export type TermSource = (typeof TERM_SOURCES)[number];

/**
 * Whether a field is in use (D-056). A question a reviewer adds while reviewing a draft is
 * `provisional`: visible only inside that draft until the draft is published, when it becomes `active`.
 */
export const FIELD_STATUSES = ['active', 'provisional'] as const;
export type FieldStatus = (typeof FIELD_STATUSES)[number];

/** Field tiers (D-012, D-022): core is on the main form, extended is asked when needed, derived is computed. */
export const FIELD_TIERS = ['core', 'extended', 'derived'] as const;
export type FieldTier = (typeof FIELD_TIERS)[number];

/**
 * When a field is asked (D-030): `profile` fields describe the business and its guarantor, are
 * asked once at sign-up and reused; `deal` fields describe one loan request.
 */
export const FIELD_SCOPES = ['profile', 'deal'] as const;
export type FieldScope = (typeof FIELD_SCOPES)[number];

/**
 * Where a field's value could be fetched instead of asked (D-030). Not integrated in the
 * take-home; recorded so the form can shrink as integrations are added.
 */
export const ENRICHMENT_SOURCES = [
  'credit_bureau', // FICO, bankruptcies, liens, judgments, revolving use
  'paynet', // PayNet MasterScore, comparable credit, trade lines
  'business_registry', // Secretary of State / KYB: start date, entity type, state
  'bank_data', // bank connection: revenue, balances, NSFs
  'document', // equipment invoice, tax returns
] as const;
export type EnrichmentSource = (typeof ENRICHMENT_SOURCES)[number];

/** Field groups. A field key starts with its group, e.g. `guarantor.fico`. */
export const FIELD_GROUPS = ['business', 'deal', 'guarantor', 'credit', 'loan', 'equipment'] as const;
export type FieldGroup = (typeof FIELD_GROUPS)[number];

/** How a field is entered on the form, which also fixes its value type. */
export const INPUT_TYPES = [
  'number',
  'currency',
  'percent',
  'boolean',
  'select', // one code from options_source
  'multiselect',
  'date',
  'text',
] as const;
export type InputType = (typeof INPUT_TYPES)[number];

export type ValueType = 'number' | 'boolean' | 'code' | 'codes' | 'date' | 'text';
export const INPUT_VALUE_TYPE: Record<InputType, ValueType> = {
  number: 'number',
  currency: 'number',
  percent: 'number',
  boolean: 'boolean',
  select: 'code',
  multiselect: 'codes',
  date: 'date',
  text: 'text',
};
