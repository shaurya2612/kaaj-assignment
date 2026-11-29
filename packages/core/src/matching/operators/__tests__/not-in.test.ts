import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../../fields/field-definition';
import { Rule } from '../../../policy/rule';
import { evalNotIn } from '../not-in';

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
    { code: 'trucking', label: 'Trucking', parent: null, synonyms: [], description: null },
    { code: 'otr_trucking', label: 'OTR Trucking', parent: 'trucking', synonyms: [], description: null },
    { code: 'construction', label: 'Construction', parent: null, synonyms: [], description: null },
  ],
  equipmentTypes: [],
};

describe('evalNotIn', () => {
  const catalog = new Map([[industryField.key, industryField]]);
  const excludeGroup = Rule.parse({ program: null, operator: 'not_in', field: 'business.industry', value: ['trucking'], severity: 'hard' }) as Extract<Rule, { operator: 'not_in' }>;
  const excludeChild = Rule.parse({ program: null, operator: 'not_in', field: 'business.industry', value: ['otr_trucking'], severity: 'hard' }) as Extract<Rule, { operator: 'not_in' }>;
  const excludeStates = Rule.parse({ program: null, operator: 'not_in', field: 'business.state', value: ['CA', 'NV'], severity: 'hard' }) as Extract<Rule, { operator: 'not_in' }>;

  it('rejects excluded group and child codes and returns unknown for ancestor codes', () => {
    expect(evalNotIn(excludeGroup, { features: { 'business.industry': 'otr_trucking' }, taxonomy, catalog }).outcome).toBe('fail');
    expect(evalNotIn(excludeGroup, { features: { 'business.industry': 'construction' }, taxonomy, catalog }).outcome).toBe('pass');
    expect(evalNotIn(excludeChild, { features: { 'business.industry': 'trucking' }, taxonomy, catalog })).toMatchObject({
      outcome: 'unknown',
      missingFields: ['business.industry'],
      detail: 'ancestor_ambiguous',
    });
  });

  it('handles non-taxonomy exclusions such as states', () => {
    expect(evalNotIn(excludeStates, { features: { 'business.state': 'CA' }, taxonomy, catalog }).outcome).toBe('fail');
    expect(evalNotIn(excludeStates, { features: { 'business.state': 'TX' }, taxonomy, catalog }).outcome).toBe('pass');
  });
});
