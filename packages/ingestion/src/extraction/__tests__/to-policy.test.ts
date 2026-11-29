import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lenderSlug, toPolicy } from '../to-policy';

const example = () => JSON.parse(readFileSync(new URL('../prompt/example-output.json', import.meta.url), 'utf8'));

describe('toPolicy', () => {
  it('turns the worked example into a valid policy', () => {
    const { policy, issues } = toPolicy(example());
    expect(issues).toEqual([]);
    expect(policy?.lender).toEqual({ slug: 'example-capital', name: 'Example Capital' });
  });

  it('turns model notes into reviewer flags, and non-requirements into clauses with their category', () => {
    const { policy } = toPolicy(example());
    const notDesired = policy!.rules.find((r) => r.field === 'guarantor.has_repossessions')!;
    expect(notDesired).toMatchObject({ operator: 'is_false', flags: [{ code: 'model_not_desired', message: expect.stringContaining('not desired') }] });
    expect(policy!.unmapped.map((u) => [u.category, u.kind])).toEqual([
      ['unmapped', 'code'],
      ['unmapped', 'code'],
      ['unmapped', 'other'],
      ['unmapped', 'field'],
      ['not_a_requirement', 'broker_terms'],
    ]);
  });

  it('repairs a yes/no rule written as a list, which would otherwise fail validation (D-064)', () => {
    const raw = example();
    raw.rules.push({ ...raw.rules[0], operator: 'not_in', field: 'loan.is_sale_leaseback', value: [1], terms: [{ term: 'Sale-Leasebacks', codes: [], confidence: 96 }], severity: 'hard' });
    const { policy, issues } = toPolicy(raw);
    expect(issues).toEqual([]);
    expect(policy!.rules.at(-1)).toMatchObject({ operator: 'is_false', field: 'loan.is_sale_leaseback', terms: [] });
  });

  it('keeps a free-text model note as a note flag, not as a flag code', () => {
    const raw = example();
    raw.rules[0].modelNotes = ['The column header is ambiguous.'];
    expect(toPolicy(raw).policy!.rules[0]!.flags).toEqual([{ code: 'model_note', message: 'The column header is ambiguous.' }]);
  });

  it('fills in properties the model leaves out for an operator (D-045)', () => {
    const { policy } = toPolicy(example());
    const docs = policy!.rules.find((r) => r.operator === 'require_docs')!;
    expect(docs.field).toBeNull();
    expect(policy!.rules.find((r) => r.operator === 'is_false')!.value).toBeNull();
  });

  it('builds the core checklist from the rules when given the catalog (D-045)', () => {
    const catalog = { coreFields: ['business.start_date', 'credit.paynet', 'equipment.year'], derivedFrom: { 'business.years_in_business': ['business.start_date'] } };
    expect(toPolicy(example(), catalog).policy!.coreChecklist.map((c) => [c.field, c.status])).toEqual([
      ['business.start_date', 'covered'],
      ['credit.paynet', 'ambiguous'],
      ['equipment.year', 'not_mentioned'],
    ]);
  });

  it('defaults whenMissing to unknown when the model leaves it null (D-029)', () => {
    expect(toPolicy(example()).policy!.rules.every((r) => r.whenMissing === 'unknown')).toBe(true);
  });

  it('lists problems instead of throwing, e.g. a rule pointing at a program that does not exist', () => {
    const bad = example();
    bad.rules[0].program = 'platinum';
    const { policy, issues } = toPolicy(bad);
    expect(policy).toBeNull();
    expect(issues).toEqual(['rules.0.program: rule points at unknown program "platinum"']);
  });
});

describe('lenderSlug', () => {
  it('makes a kebab-case slug', () => {
    expect(lenderSlug('Advantage+ Financing & Co.')).toBe('advantage-financing-and-co');
  });
});
