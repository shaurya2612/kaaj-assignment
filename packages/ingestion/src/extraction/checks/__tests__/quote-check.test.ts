import { describe, expect, it } from 'vitest';
import { policyOf, rule } from '../../../../test/policies';
import { locateQuote, quoteCheck, quoteFlags } from '../quote-check';

const pages = [
  { page: 1, text: 'Requirement Gold Silver\nMinimum FICO 720 690\nMaximum amount $350,000 $200,000' },
  { page: 2, text: 'No open tax liens.\nRepossessions are not desired.' },
];

describe('locateQuote', () => {
  it('finds an exact quote on its cited page, whatever the spacing and punctuation', () => {
    expect(locateQuote({ page: 1, quote: 'Minimum  FICO 720 690' }, pages)).toEqual({ status: 'found', page: 1 });
    expect(locateQuote({ page: 1, quote: 'maximum amount $350000 $200000' }, pages)).toEqual({ status: 'found', page: 1 });
  });

  it('accepts table text that comes out of the PDF in a different order', () => {
    expect(locateQuote({ page: 1, quote: 'Minimum FICO 690 720' }, pages).status).toBe('found');
  });

  it('reports a quote that is only on another page, or nowhere', () => {
    expect(locateQuote({ page: 1, quote: 'No open tax liens.' }, pages)).toEqual({ status: 'other_page', page: 2 });
    expect(locateQuote({ page: 1, quote: 'Minimum FICO 680' }, pages)).toEqual({ status: 'missing', page: null });
    expect(locateQuote({ page: 9, quote: 'Minimum FICO 720' }, pages)).toEqual({ status: 'other_page', page: 1 });
  });
});

describe('quoteFlags', () => {
  it('flags a missing source, a wrong page and a quote not in the document', () => {
    expect(quoteFlags(null, pages)[0]?.code).toBe('no_source');
    expect(quoteFlags({ page: 1, quote: 'Repossessions are not desired.' }, pages)).toEqual([
      { code: 'quote_wrong_page', message: 'The quote is on page 2, not page 1.' },
    ]);
    expect(quoteFlags({ page: 2, quote: 'Bankruptcies are not allowed.' }, pages)[0]?.code).toBe('quote_not_found');
    expect(quoteFlags({ page: 2, quote: 'No open tax liens.' }, pages)).toEqual([]);
  });
});

describe('quoteCheck', () => {
  it('returns the flags for each rule in order (D-007)', () => {
    const policy = policyOf([
      rule({ operator: 'min', field: 'guarantor.fico', value: 720 }, 'Minimum FICO 720 690'),
      rule({ operator: 'min', field: 'guarantor.fico', value: 700 }, 'Minimum FICO 700'),
    ]);
    expect(quoteCheck(policy, pages).map((f) => f.map((x) => x.code))).toEqual([[], ['quote_not_found']]);
  });
});
