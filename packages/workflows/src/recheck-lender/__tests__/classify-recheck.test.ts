import { FieldDefinition, Policy } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { classifyRecheckApps } from '../classify-recheck';

const catalog = [
  FieldDefinition.parse({ key: 'guarantor.fico', label: 'FICO', question: 'FICO?', inputType: 'number', tier: 'core', scope: 'profile' }),
  FieldDefinition.parse({ key: 'equipment.mileage', label: 'Mileage', question: 'Mileage?', inputType: 'number', tier: 'extended', scope: 'deal' }),
];

const basePolicy = Policy.parse({
  lender: { slug: 'citizens', name: 'Citizens' },
  programs: [{ key: 't1', name: 'Tier 1', rank: 1 }],
  rules: [
    { program: 't1', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' },
    { program: 't1', operator: 'max', field: 'equipment.mileage', value: 350000, severity: 'hard' },
    { program: null, operator: 'require_docs', value: { documents: ['3 months bank statements'] }, severity: 'doc_requirement', message: '3 months bank statements' },
  ],
});

describe('classifyRecheckApps', () => {
  const apps = [
    { applicationId: 'truck-app', answers: { 'guarantor.fico': 720, 'equipment.mileage': 120000 }, hasPreviousResult: true },
    { applicationId: 'excavator-app', answers: { 'guarantor.fico': 720 }, hasPreviousResult: true },
  ];

  it('rechecks all open apps on first publish or when a hard rule is added/removed', () => {
    const first = classifyRecheckApps({ previousPolicy: null, newPolicy: basePolicy, catalog, apps });
    expect([...first.values()]).toEqual(['recheck', 'recheck']);

    const addedRule = Policy.parse({
      ...basePolicy,
      rules: [...basePolicy.rules, { program: 't1', operator: 'min', field: 'guarantor.fico', value: 650, severity: 'soft' }],
    });
    const added = classifyRecheckApps({ previousPolicy: basePolicy, newPolicy: addedRule, catalog, apps });
    expect([...added.values()]).toEqual(['recheck', 'recheck']);
  });

  it('rechecks only apps with an answer for a value-only threshold change and carries over the rest', () => {
    const tighterMileage = Policy.parse({
      ...basePolicy,
      rules: [basePolicy.rules[0]!, { ...basePolicy.rules[1]!, value: 300000 }, basePolicy.rules[2]!],
    });
    const res = classifyRecheckApps({ previousPolicy: basePolicy, newPolicy: tighterMileage, catalog, apps });
    expect(res.get('truck-app')).toBe('recheck');
    expect(res.get('excavator-app')).toBe('carry_over');
  });

  it('carries over with updated info notes when only doc/pricing/manual rules change', () => {
    const docChange = Policy.parse({
      ...basePolicy,
      rules: [
        basePolicy.rules[0]!,
        basePolicy.rules[1]!,
        { program: null, operator: 'require_docs', value: { documents: ['6 months bank statements'] }, severity: 'doc_requirement', message: '6 months bank statements' },
      ],
    });
    const res = classifyRecheckApps({ previousPolicy: basePolicy, newPolicy: docChange, catalog, apps });
    expect(res.get('truck-app')).toBe('carry_over_info');
    expect(res.get('excavator-app')).toBe('carry_over_info');
  });
});
