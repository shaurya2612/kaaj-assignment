import { describe, expect, it } from 'vitest';
import { comparePage, guidelinePages } from '../compare-text';

describe('guidelinePages', () => {
  it('splits a guideline file on its page markers', () => {
    const pages = guidelinePages('# Source: x.pdf\n---- Page 1 ----\nTier 1\n---- Page 2 ----\nFAQS\n');
    expect([...pages.keys()]).toEqual([1, 2]);
    expect(pages.get(2)?.trim()).toBe('FAQS');
  });

  it('returns no pages when there are no markers', () => {
    expect(guidelinePages('just text').size).toBe(0);
  });
});

describe('comparePage', () => {
  it('scores identical text as full recall and precision, ignoring case, bullets and table pipes', () => {
    expect(comparePage(1, '• FICO 725 710', '| fico | 725 | 710 |')).toMatchObject({ recall: 1, precision: 1, missing: [] });
  });

  it('reports guideline words the extraction lost, counting repeats', () => {
    const c = comparePage(1, 'TIB 3', 'TIB 3 3 2');
    expect(c.recall).toBe(0.5);
    expect(c.precision).toBe(1);
    expect(c.missing).toEqual(['3', '2']);
  });

  it('lowers precision for extra words in the extraction', () => {
    expect(comparePage(1, 'Tier 1 noise noise', 'Tier 1').precision).toBe(0.5);
  });

  it('treats an empty guideline page as fully recalled', () => {
    expect(comparePage(1, 'anything', '').recall).toBe(1);
  });
});
