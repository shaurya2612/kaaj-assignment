import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { Policy } from '../../policy/policy';
import { evaluatePolicy } from '../evaluate-policy';

const field = (key: string, label: string, inputType: FieldDefinition['inputType'] = 'number'): FieldDefinition => ({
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
  scope: 'profile',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
});

describe('evaluatePolicy', () => {
  it('evaluates a single-program/no-program policy and skips resolved unmapped clauses', () => {
    const policy = Policy.parse({
      lender: { slug: 'adv', name: 'Advantage+' },
      programs: [],
      rules: [
        { program: null, operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard' },
        { program: null, operator: 'manual', message: 'Underwriting call on every application.', severity: 'manual_check' },
      ],
      unmapped: [
        { source: { page: 1, quote: '10% down' }, reason: 'No down payment field', category: 'unmapped', kind: 'field' },
      ],
    });

    const match = evaluatePolicy({
      lenderId: 'l-adv',
      policyVersionId: 'v-1',
      policy,
      answers: { 'guarantor.fico': 720 },
      asOf: '2026-11-29',
      taxonomy: { industries: [], equipmentTypes: [] },
      catalog: [field('guarantor.fico', 'Guarantor credit score')],
    });

    expect(match.status).toBe('eligible');
    expect(match.eligible).toBe(true);
    expect(match.bestConfirmed?.name).toBe('Standard');
    // Single-program lender: ((50 * 0.4 + 20 * 1) / 70) * 100 = 57.14 -> 57
    expect(match.fitScore).toBe(57);
    expect(match.alsoAsks).toEqual([{ kind: 'manual_check', message: 'Underwriting call on every application.', source: null }]);
    expect(match.alsoNoted).toEqual([{ quote: '10% down', page: 1, reason: 'No down payment field' }]);
  });
});
