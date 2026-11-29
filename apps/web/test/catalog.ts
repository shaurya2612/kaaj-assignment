/** A small field catalog and taxonomy for review-screen tests. */
import type { Field, Taxonomy } from '@/lib/api-types';

export const field = (key: string, label: string, inputType: Field['inputType'], extra: Partial<Field> = {}): Field => ({
  key,
  label,
  question: `${label}?`,
  helpText: null,
  inputType,
  unit: null,
  optionsSource: null,
  options: null,
  validation: null,
  tier: 'core',
  scope: 'deal',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
  ...extra,
});

export const FIELDS: Field[] = [
  field('guarantor.fico', 'Guarantor credit score', 'number'),
  field('loan.amount', 'Loan amount', 'currency', { unit: 'USD' }),
  field('business.years_in_business', 'Years in business', 'number', { unit: 'years' }),
  field('business.industry', 'Industry', 'select', { optionsSource: 'taxonomy:industry' }),
  field('business.state', 'State', 'select', { optionsSource: 'us_states' }),
  field('guarantor.has_judgments', 'Has judgments', 'boolean'),
];

export const TAXONOMY: Taxonomy = {
  industries: [
    { code: 'cannabis', label: 'Cannabis', parentCode: null, description: null },
    { code: 'dental_practice', label: 'Dental practice', parentCode: null, description: null },
  ],
  equipmentTypes: [],
};
