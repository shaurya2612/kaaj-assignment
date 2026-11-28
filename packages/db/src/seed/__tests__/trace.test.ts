import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadStartingData, parseStartingData } from '../starting-data';
import { normalizeText, untracedQuotes } from '../trace';

const GUIDELINES_DIR = new URL('../../../../../.data/lender_guidelines/', import.meta.url);

describe('normalizeText', () => {
  it('ignores case and collapses whitespace', () => {
    expect(normalizeText('FICO   725\n  710 ')).toBe('fico 725 710');
  });
});

describe('untracedQuotes', () => {
  const data = parseStartingData({
    fields: [
      {
        key: 'guarantor.fico',
        label: 'FICO',
        question: 'Score?',
        inputType: 'number',
        tier: 'core',
        scope: 'profile',
        sources: [
          { file: 'stearns_bank.md', quote: 'fico 725 710' },
          { file: 'stearns_bank.md', quote: 'FICO 800' },
          { file: 'missing.md', quote: 'x' },
        ],
      },
    ],
    industries: [],
    equipmentTypes: [],
  });

  it('reports quotes missing from their file, and files that do not exist', () => {
    const files: Record<string, string> = { 'stearns_bank.md': 'Tier 1\nFICO   725   710   700' };
    expect(untracedQuotes(data, (f) => files[f]).map((u) => [u.source.quote, u.reason])).toEqual([
      ['FICO 800', 'quote not found'],
      ['x', 'no such guideline file'],
    ]);
  });

  // The guideline files are gitignored (D-023), so this only runs where they've been copied in.
  it.skipIf(!existsSync(GUIDELINES_DIR))('finds every quote in the committed seed data', () => {
    const read = (file: string) => {
      const url = new URL(file, GUIDELINES_DIR);
      return existsSync(url) ? readFileSync(url, 'utf8') : undefined;
    };
    expect(untracedQuotes(loadStartingData(), read)).toEqual([]);
  });
});
