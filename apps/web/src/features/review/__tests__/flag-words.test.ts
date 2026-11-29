import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { flagWords } from '../flag-words';

describe('flagWords', () => {
  const catalog = buildCatalog(FIELDS, TAXONOMY);

  it('titles a check’s flag in words and swaps field keys in its message', () => {
    expect(flagWords({ code: 'out_of_range', message: '7200 is outside the valid range for guarantor.fico (300–850).' }, catalog)).toEqual({
      title: 'A value looks out of range',
      detail: '7200 is outside the valid range for “Guarantor credit score” (300–850).',
      support: null,
      isNote: false,
    });
  });

  it('explains technical messages in words and keeps the original for support', () => {
    const words = flagWords({ code: 'operator_mismatch', message: '"max" needs a number field, but guarantor.has_judgments is boolean.' }, catalog);
    expect(words.title).toBe('This kind of check doesn’t suit the answer');
    expect(words.detail).not.toMatch(/boolean|max/);
    expect(words.support).toContain('boolean');
  });

  it('marks the reader’s own notes as notes, and titles unknown codes generically', () => {
    expect(flagWords({ code: 'model_note', message: 'Licensing isn’t captured.' }, catalog)).toMatchObject({ title: 'Note from the reading', isNote: true });
    expect(flagWords({ code: 'something_new', message: 'x' }, catalog).title).toBe('Flagged by a check');
  });
});
