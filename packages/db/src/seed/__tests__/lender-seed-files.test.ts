import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SEED } from '../../../test/lender-seed';
import { readLenderSeeds, writeLenderSeed } from '../lender-seed-files';

const dir = () => mkdtempSync(join(tmpdir(), 'lender-seeds-'));

describe('writeLenderSeed', () => {
  it('writes the seed as <slug>.json', () => {
    const d = dir();
    const path = writeLenderSeed(SEED, d);
    expect(path).toBe(join(d, 'north-bank.json'));
    expect(JSON.parse(readFileSync(path, 'utf8')).policy.lender.slug).toBe('north-bank');
  });
});

describe('readLenderSeeds', () => {
  it('reads back what was written, and nothing from a missing folder', () => {
    const d = dir();
    writeLenderSeed(SEED, d);
    expect(readLenderSeeds(d)).toEqual([SEED]);
    expect(readLenderSeeds(join(d, 'missing'))).toEqual([]);
  });

  it('names the file that isn’t a valid seed', () => {
    const d = dir();
    writeFileSync(join(d, 'broken.json'), '{"guidelineFile":"x.md"}');
    expect(() => readLenderSeeds(d)).toThrow(/broken\.json isn't a valid lender seed/);
  });
});

/** The committed policies, by lender: each ambiguous reading is logged in DECISIONS.md and pinned here. */
describe('readLenderSeeds: the committed lender readings', () => {
  const seeds = new Map(readLenderSeeds().map((s) => [s.policy.lender.slug, s.policy]));
  const lender = (slug: string) => seeds.get(slug)!;
  const quoted = (slug: string, quote: string) => lender(slug).rules.filter((r) => r.source?.quote === quote);
  const guarantor = (has: boolean) => ({ '==': [{ var: 'deal.has_guarantor' }, has] });

  it('Stearns: Corp only means no guarantor, PayNet tiers need a score, and Comp Debt is any one of three (D-065)', () => {
    expect(quoted('stearns-bank', 'Paynet 700 690 680').every((r) => JSON.stringify(r.appliesWhen) === JSON.stringify(guarantor(false)))).toBe(true);
    expect(quoted('stearns-bank', 'Paynet 685 675 665').every((r) => JSON.stringify(r.appliesWhen).includes('"!=":[{"var":"credit.paynet"},null]'))).toBe(true);
    const [comp] = quoted('stearns-bank', 'Comp Debt');
    expect(comp).toMatchObject({ operator: 'expression', severity: 'hard', value: { or: [expect.anything(), expect.anything()] } });
  });

  it('Falcon: one pricing program, trucking A/B credit as an underwriter check, app-only limits as documents (D-066)', () => {
    expect(lender('falcon-equipment-finance').programs.map((p) => p.key)).toEqual(['standard']);
    expect(quoted('falcon-equipment-finance', 'All Trucking: A/B CREDITS ONLY')).toMatchObject([{ operator: 'manual' }]);
    expect(lender('falcon-equipment-finance').rules.filter((r) => r.operator === 'require_docs')).toHaveLength(3);
    expect(lender('falcon-equipment-finance').rules.find((r) => r.field === 'business.trucks_operated')).toMatchObject({ operator: 'min', value: 5 });
  });

  it('Advantage+: "Non-Trucking" excludes trucking, and the working-spouse preference isn’t used (D-067)', () => {
    expect(lender('advantage-financing').rules.find((r) => r.operator === 'not_in' && r.field === 'business.industry')).toMatchObject({ value: ['trucking'], severity: 'hard' });
    expect(lender('advantage-financing').rules.some((r) => JSON.stringify(r).toLowerCase().includes('spouse'))).toBe(false);
  });

  it('Apex: personal-guarantee grids need a guarantor, Corp. Only needs none, and A+ takes the industry or the equipment (D-068)', () => {
    const programs = new Map(lender('apex-commercial-capital').programs.map((p) => [p.key, p]));
    expect(programs.get('standard_a')!.appliesWhen).toEqual(guarantor(true));
    expect(programs.get('corp_only')!.appliesWhen).toEqual(guarantor(false));
    expect(programs.get('a_plus')!.rank).toBe(1);
    const aPlus = lender('apex-commercial-capital').rules.find((r) => r.program === 'a_plus' && r.operator === 'expression');
    expect(Object.keys(aPlus!.value as object)).toEqual(['or']);
  });

  it('Citizens: tier amounts stand in for the total relationship, bankruptcy means 6+ whole years, and older models aren’t offered (D-069)', () => {
    const amount = (program: string) => lender('citizens-bank').rules.find((r) => r.program === program && r.field === 'loan.amount');
    expect([amount('tier1_general'), amount('tier2_startup'), amount('tier2_non_homeowner'), amount('tier3_full_financials')].map((r) => [r?.operator, r?.value])).toEqual([
      ['max', 75000],
      ['max', 50000],
      ['max', 50000],
      ['max', 1000000],
    ]);
    expect(lender('citizens-bank').rules.find((r) => r.field === 'guarantor.years_since_bankruptcy')).toMatchObject({ operator: 'min', value: 6 });
    const trailers = quoted('citizens-bank', 'Class 8 Trailers')[0]!.value as { rows: { when: unknown[]; max: number | null }[] };
    expect(trailers.rows.at(-1)).toEqual({ when: [{ between: [null, 2010] }], max: null });
  });
});
