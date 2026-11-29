import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../../fields/field-definition';
import { Rule } from '../../../policy/rule';
import { evalIn } from '../in';

const industryField: FieldDefinition = {
  key: 'business.industry',
  label: 'Industry',
  question: 'Industry?',
  helpText: null,
  inputType: 'select',
  unit: null,
  optionsSource: 'taxonomy:industry',
  options: null,
  validation: null,
  tier: 'core',
  scope: 'profile',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
};

const taxonomy = {
  industries: [
    { code: 'transportation', label: 'Transportation', parent: null, synonyms: [], description: null },
    { code: 'trucking', label: 'Trucking', parent: 'transportation', synonyms: [], description: null },
    { code: 'otr_trucking', label: 'OTR Trucking', parent: 'trucking', synonyms: [], description: null },
  ],
  equipmentTypes: [],
};

describe('evalIn', () => {
  const rule = Rule.parse({ program: null, operator: 'in', field: 'business.industry', value: ['trucking'], severity: 'hard' }) as Extract<Rule, { operator: 'in' }>;
  const childRule = Rule.parse({ program: null, operator: 'in', field: 'business.industry', value: ['otr_trucking'], severity: 'hard' }) as Extract<Rule, { operator: 'in' }>;
  const stateRule = Rule.parse({ program: null, operator: 'in', field: 'business.state', value: ['TX', 'FL'], severity: 'hard' }) as Extract<Rule, { operator: 'in' }>;
  const catalog = new Map([[industryField.key, industryField]]);

  it('matches child codes via taxonomy ancestors and returns unknown when an ancestor is too broad', () => {
    expect(evalIn(rule, { features: { 'business.industry': 'otr_trucking' }, taxonomy, catalog }).outcome).toBe('pass');
    expect(evalIn(rule, { features: { 'business.industry': 'other' }, taxonomy, catalog }).outcome).toBe('fail');
    expect(evalIn(childRule, { features: { 'business.industry': 'trucking' }, taxonomy, catalog })).toMatchObject({
      outcome: 'unknown',
      missingFields: ['business.industry'],
      detail: 'ancestor_ambiguous',
    });
  });

  it('matches exact values on non-taxonomy fields', () => {
    expect(evalIn(stateRule, { features: { 'business.state': 'TX' }, taxonomy, catalog }).outcome).toBe('pass');
    expect(evalIn(stateRule, { features: { 'business.state': 'CA' }, taxonomy, catalog }).outcome).toBe('fail');
  });
});
