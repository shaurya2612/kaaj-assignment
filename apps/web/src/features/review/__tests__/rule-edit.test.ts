import type { LookupTable } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import type { ReviewRule } from '@/lib/api-types';
import { draftOf, draftProblem, isEditable, patchFor } from '../rule-edit';

const base = { id: 'r1', program: null, appliesWhen: null, whenMissing: 'unknown', message: null, source: null, reviewStatus: 'pending', confidence: null, terms: [], flags: [] };
const rule = (r: object) => ({ ...base, ...r }) as unknown as ReviewRule;

describe('draftOf', () => {
  it('offers the threshold and required/preferred on a check', () => {
    expect(draftOf(rule({ operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard' }))).toEqual({ severity: 'hard', numbers: [680], codes: null, text: null, table: null });
    expect(draftOf(rule({ operator: 'between', field: 'loan.amount', value: [1, 9], severity: 'soft' })).numbers).toEqual([1, 9]);
  });

  it('offers the instruction, documents, rate range or table on other policy rules', () => {
    expect(draftOf(rule({ operator: 'manual', field: null, value: null, severity: 'manual_check', message: 'Call it' })).text).toBe('Call it');
    expect(draftOf(rule({ operator: 'require_docs', field: null, value: { documents: ['A', 'B'] }, severity: 'doc_requirement', message: 'x' })).text).toBe('A\nB');
    expect(draftOf(rule({ operator: 'rate_adjustment', field: null, value: { minPct: 0.5, maxPct: 1 }, severity: 'pricing', message: 'x' })).numbers).toEqual([0.5, 1]);
    const value = { dims: ['equipment.age_years'], rows: [{ when: [{ between: [0, 3] }], max: 72 }] };
    const table = draftOf(rule({ operator: 'lookup', field: 'loan.term_months', value, severity: 'hard' }));
    expect(table).toMatchObject({ numbers: null, table: value, severity: 'hard' });
    expect(isEditable(draftOf(rule({ operator: 'rate_adjustment', field: null, value: { minPct: 0, maxPct: 0 }, severity: 'pricing', message: 'x' })))).toBe(true);
  });
});

describe('draftProblem', () => {
  const d = { severity: null, numbers: null, codes: null, text: null, table: null };
  it('explains what stops a save', () => {
    expect(draftProblem({ ...d, numbers: [Number.NaN] })).toBe('Enter a number.');
    expect(draftProblem({ ...d, numbers: [9, 1] })).toMatch(/lower amount/);
    expect(draftProblem({ ...d, codes: [] })).toMatch(/at least one/);
    expect(draftProblem({ ...d, text: '  ' })).toMatch(/empty/);
    expect(draftProblem({ ...d, numbers: [1, 9] })).toBeNull();
    expect(draftProblem({ ...d, table: { dims: ['equipment.age_years'], rows: [{ when: [{ between: [0, 3] }], max: Number.NaN }] } })).toMatch(/Row 1/);
  });
});

describe('patchFor', () => {
  it('sends the new threshold and a changed severity', () => {
    const r = rule({ operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard' });
    expect(patchFor(r, { ...draftOf(r), numbers: [700], severity: 'soft' })).toEqual({ severity: 'soft', value: 700 });
    const range = rule({ operator: 'rate_adjustment', field: null, value: { minPct: 0.5, maxPct: 1 }, severity: 'pricing', message: 'x' });
    expect(patchFor(range, { ...draftOf(range), numbers: [0.25, 0.75] })).toEqual({ value: { minPct: 0.25, maxPct: 0.75 } });
  });

  it('keeps the lender wording in step with the codes (D-043)', () => {
    const r = rule({
      operator: 'not_in',
      field: 'business.industry',
      value: ['cannabis', 'gambling', 'firearms'],
      severity: 'hard',
      terms: [{ term: 'cannabis or gambling', codes: ['cannabis', 'gambling'], confidence: 90 }, { term: 'guns', codes: ['firearms'], confidence: 80 }],
    });
    const patch = patchFor(r, { ...draftOf(r), codes: ['cannabis', 'adult'] }, [{ value: 'adult', label: 'Adult entertainment' }]);
    expect(patch).toEqual({
      value: ['cannabis', 'adult'],
      terms: [{ term: 'cannabis or gambling', codes: ['cannabis'], confidence: 90 }, { term: 'Adult entertainment', codes: ['adult'], confidence: null }],
    });
  });

  it('sends the whole edited table (D-058)', () => {
    const value: LookupTable = { dims: ['equipment.age_years'], rows: [{ when: [{ between: [0, 3] }], max: 72 }] };
    const r = rule({ operator: 'lookup', field: 'loan.term_months', value, severity: 'hard' });
    const edited: LookupTable = { ...value, rows: [{ when: [{ between: [0, 4] }], max: 84 }] };
    expect(patchFor(r, { ...draftOf(r), table: edited })).toEqual({ value: edited });
  });

  it('sends a trimmed instruction, or the documents one per line', () => {
    const m = rule({ operator: 'manual', field: null, value: null, severity: 'manual_check', message: 'a' });
    expect(patchFor(m, { ...draftOf(m), text: ' Check it ' })).toEqual({ message: 'Check it' });
    const docs = rule({ operator: 'require_docs', field: null, value: { documents: ['A'] }, severity: 'doc_requirement', message: 'x' });
    expect(patchFor(docs, { ...draftOf(docs), text: 'A\n\n B ' })).toEqual({ value: { documents: ['A', 'B'] } });
  });
});
