import { describe, expect, it } from 'vitest';
import { wordDiff } from '../word-diff';

describe('wordDiff', () => {
  it('marks only the words that changed', () => {
    const d = wordDiff('Guarantor credit score must be at least 660.', 'Guarantor credit score must be at least 680.');
    expect(d.before).toEqual([
      { text: 'Guarantor credit score must be at least ', op: 'same' },
      { text: '660.', op: 'removed' },
    ]);
    expect(d.after.at(-1)).toEqual({ text: '680.', op: 'added' });
  });

  it('handles words added in the middle', () => {
    const d = wordDiff('Loan amount must be at most $75,000.', 'Loan amount must be at most $75,000, when the deal is new.');
    expect(d.before.every((p) => p.op === 'same')).toBe(false);
    expect(d.after.filter((p) => p.op === 'added').map((p) => p.text).join('')).toContain('when the deal is new.');
  });

  it('gives the whole sentence as unchanged when nothing changed', () => {
    expect(wordDiff('Same words.', 'Same words.')).toEqual({ before: [{ text: 'Same words.', op: 'same' }], after: [{ text: 'Same words.', op: 'same' }] });
  });
});
