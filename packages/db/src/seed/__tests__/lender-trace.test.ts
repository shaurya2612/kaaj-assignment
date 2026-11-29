import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SEED } from '../../../test/lender-seed';
import { readLenderSeeds } from '../lender-seed-files';
import { hasContactDetails, lenderQuoteProblems } from '../lender-trace';

const DATA = new URL('../../../../../.data/', import.meta.url);
const TEXT = 'Tier 1  FICO 700. Up to $75,000. Homeownership required. Call us anytime. Subject to credit approval.';

describe('hasContactDetails', () => {
  it('spots email addresses and phone numbers', () => {
    expect(hasContactDetails('write to jo@lender.com')).toBe(true);
    expect(hasContactDetails('PH: 501-451-5113')).toBe(true);
    expect(hasContactDetails('(262) 439-7600')).toBe(true);
    expect(hasContactDetails('$75,000 ALL IN, 2014-2015 36 months')).toBe(false);
  });
});

describe('lenderQuoteProblems', () => {
  it('finds every quote in the lender’s text, ignoring case and spacing', () => {
    expect(lenderQuoteProblems(SEED, () => TEXT.toUpperCase())).toEqual([]);
  });

  it('reports a quote the text doesn’t have, missing text, and contact details', () => {
    const seed = { ...SEED, policy: { ...SEED.policy, rules: [{ ...SEED.policy.rules[0]!, source: { page: 1, quote: 'Call 501-451-5113' } }] } };
    expect(lenderQuoteProblems(seed, () => TEXT).map((p) => [p.entry, p.reason])).toEqual([
      ['rule 0', 'contact details'],
      ['rule 0', 'quote not found'],
    ]);
    expect(lenderQuoteProblems(SEED, () => undefined).every((p) => p.reason === 'no guideline text')).toBe(true);
  });

  // The lender texts are gitignored (D-023), so this only runs where they've been copied in. A quote may come
  // from the curated guideline file or from the PDF's own text, which keeps the original table layout.
  it.skipIf(!existsSync(new URL('lender_guidelines/', DATA)))('finds every quote in the committed lender seeds', () => {
    const read = (file: string) => {
      const paths = [new URL(`lender_guidelines/${file}`, DATA), new URL(`extracted/${file.replace(/\.md$/, '.extracted.md')}`, DATA)];
      const found = paths.filter((p) => existsSync(p)).map((p) => readFileSync(p, 'utf8'));
      return found.length ? found.join('\n') : undefined;
    };
    const seeds = readLenderSeeds();
    expect(seeds.length).toBe(5);
    expect(seeds.flatMap((s) => lenderQuoteProblems(s, read).map((p) => ({ lender: s.policy.lender.slug, ...p })))).toEqual([]);
  });
});
