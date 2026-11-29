import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { Rule } from '../../policy/rule';
import { evaluateRule } from '../evaluate-rule';
import { buildVocabulary } from '../explain';

const field = (overrides: Partial<FieldDefinition> & Pick<FieldDefinition, 'key' | 'label'>): FieldDefinition => ({
  question: `${overrides.label}?`,
  helpText: null,
  inputType: 'number',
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
  ...overrides,
});

const catalogList: FieldDefinition[] = [
  field({ key: 'equipment.type', label: 'Equipment type', inputType: 'select', optionsSource: 'taxonomy:equipment' }),
  field({
    key: 'equipment.mileage',
    label: 'Mileage',
    tier: 'extended',
    askWhen: { in: [{ var: 'equipment.type' }, ['class_8_truck']] },
  }),
  field({ key: 'credit.paynet', label: 'PayNet MasterScore', scope: 'profile' }),
  field({ key: 'guarantor.fico', label: 'Guarantor credit score', scope: 'profile' }),
  field({ key: 'loan.amount', label: 'Loan amount', inputType: 'currency', unit: 'USD' }),
];

const taxonomy = {
  industries: [],
  equipmentTypes: [
    { code: 'class_8_truck', label: 'Class 8 truck', parent: null, synonyms: [], description: null, isVehicle: true, isTitled: true, requiresCdl: true },
    { code: 'forklift', label: 'Forklift', parent: null, synonyms: [], description: null, isVehicle: false, isTitled: false, requiresCdl: false },
  ],
};

const catalog = new Map(catalogList.map((f) => [f.key, f]));
const vocab = buildVocabulary(catalogList, taxonomy);

describe('evaluateRule', () => {
  it('marks rules not_applicable when appliesWhen is false or field is not in play', () => {
    const mileageRule = Rule.parse({ program: null, operator: 'max', field: 'equipment.mileage', value: 350000, severity: 'hard' });
    const res = evaluateRule(mileageRule, { features: { 'equipment.type': 'forklift' }, taxonomy, catalog }, vocab);
    expect(res.outcome).toBe('not_applicable');

    const conditionalFico = Rule.parse({
      program: 'tier_1',
      operator: 'min',
      field: 'guarantor.fico',
      value: 725,
      severity: 'hard',
      appliesWhen: { '!=': [{ var: 'credit.paynet' }, null] },
    });
    expect(evaluateRule(conditionalFico, { features: { 'guarantor.fico': 730 }, taxonomy, catalog }, vocab).outcome).toBe('not_applicable');
  });

  it('turns doc, pricing, and manual rules into info when applicable', () => {
    const docs = Rule.parse({
      program: null,
      operator: 'require_docs',
      severity: 'doc_requirement',
      message: 'Full financials required over $200,000.',
      value: { documents: ['Tax returns'] },
      appliesWhen: { '>': [{ var: 'loan.amount' }, 200000] },
    });
    expect(evaluateRule(docs, { features: { 'loan.amount': 250000 }, taxonomy, catalog }, vocab)).toMatchObject({
      outcome: 'info',
      message: 'Full financials required over $200,000.',
    });
    expect(evaluateRule(docs, { features: { 'loan.amount': 100000 }, taxonomy, catalog }, vocab).outcome).toBe('not_applicable');
  });

  it('respects whenMissing and returns unknown with missingFields by default', () => {
    const paynet = Rule.parse({ program: null, operator: 'min', field: 'credit.paynet', value: 660, severity: 'hard' });
    expect(evaluateRule(paynet, { features: {}, taxonomy, catalog }, vocab)).toMatchObject({
      outcome: 'unknown',
      missingFields: ['credit.paynet'],
    });

    const passIfMissing = Rule.parse({ program: null, operator: 'min', field: 'credit.paynet', value: 660, severity: 'hard', whenMissing: 'pass' });
    expect(evaluateRule(passIfMissing, { features: {}, taxonomy, catalog }, vocab).outcome).toBe('pass');
  });
});
