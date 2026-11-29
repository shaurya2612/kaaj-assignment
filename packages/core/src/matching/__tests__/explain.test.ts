import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { Rule } from '../../policy/rule';
import { buildVocabulary, explainCriterion } from '../explain';

const f = (overrides: Partial<FieldDefinition> & Pick<FieldDefinition, 'key' | 'label'>): FieldDefinition => ({
  question: `${overrides.label}?`,
  helpText: null,
  inputType: 'number',
  unit: null,
  optionsSource: null,
  options: null,
  validation: null,
  tier: 'core',
  scope: 'profile',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
  ...overrides,
});

const vocab = buildVocabulary(
  [
    f({ key: 'guarantor.fico', label: 'Guarantor credit score' }),
    f({ key: 'loan.term_months', label: 'Term', unit: 'months', scope: 'deal' }),
    f({ key: 'business.industry', label: 'Industry', inputType: 'select', optionsSource: 'taxonomy:industry' }),
  ],
  {
    industries: [{ code: 'cannabis', label: 'Cannabis', parent: null, synonyms: [], description: null }],
    equipmentTypes: [],
  },
);

describe('explainCriterion', () => {
  it('explains min, lookup, not_in, and unknown outcomes in plain language', () => {
    const ficoRule = Rule.parse({ program: null, operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' });
    expect(explainCriterion(ficoRule, 'fail', { actual: 600, limit: 700 }, vocab)).toBe(
      'Guarantor credit score not met: minimum is 700, and yours is 600.',
    );

    const lookupRule = Rule.parse({
      program: null,
      operator: 'lookup',
      field: 'loan.term_months',
      severity: 'hard',
      value: { dims: ['equipment.year'], rows: [{ when: [{ between: [2020, null] }], max: 48 }] },
    });
    expect(explainCriterion(lookupRule, 'fail', { actual: 60, limit: 48 }, vocab)).toBe(
      'Term not met: maximum allowed is 48 months, and yours is 60 months.',
    );
    expect(explainCriterion(lookupRule, 'fail', { actual: 24, limit: null, detail: 'not_offered' }, vocab)).toBe(
      'Term not offered for these equipment details.',
    );

    const industryRule = Rule.parse({ program: null, operator: 'not_in', field: 'business.industry', value: ['cannabis'], severity: 'hard' });
    expect(explainCriterion(industryRule, 'fail', { actual: 'cannabis', limit: ['cannabis'] }, vocab)).toBe(
      'Industry not met: Cannabis is excluded by this lender.',
    );
    expect(explainCriterion(ficoRule, 'unknown', { missingFields: ['guarantor.fico'] }, vocab)).toBe(
      'Needs Guarantor credit score to check: Guarantor credit score at least 700.',
    );
  });

  it('namespaces industry and equipment taxonomy labels by field optionsSource', () => {
    const sharedCodeVocab = buildVocabulary(
      [
        f({ key: 'business.industry', label: 'Industry', inputType: 'select', optionsSource: 'taxonomy:industry' }),
        f({ key: 'equipment.type', label: 'Equipment type', inputType: 'select', optionsSource: 'taxonomy:equipment', scope: 'deal' }),
      ],
      {
        industries: [{ code: 'logging', label: 'Logging business', parent: null, synonyms: [], description: null }],
        equipmentTypes: [
          { code: 'logging', label: 'Logging machinery', parent: null, synonyms: [], description: null, isVehicle: false, isTitled: false, requiresCdl: false },
        ],
      },
    );
    expect(sharedCodeVocab.codeLabel?.('business.industry', 'logging')).toBe('Logging business');
    expect(sharedCodeVocab.codeLabel?.('equipment.type', 'logging')).toBe('Logging machinery');
  });
});
