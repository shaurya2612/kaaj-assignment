import { describe, expect, it } from 'vitest';
import { vocabularyFrom } from '../vocabulary';

describe('vocabularyFrom', () => {
  it('looks up fields and code labels, and knows nothing else', () => {
    const vocab = vocabularyFrom({ 'guarantor.fico': { label: 'Credit score', inputType: 'number', unit: null } }, { CA: 'California' });
    expect(vocab.field('guarantor.fico')?.label).toBe('Credit score');
    expect(vocab.field('loan.amount')).toBeUndefined();
    expect(vocab.codeLabel('business.state', 'CA')).toBe('California');
    expect(vocab.codeLabel('business.state', 'NV')).toBeUndefined();
  });
});
