import { describe, expect, it } from 'vitest';
import { codeTarget, fieldTarget, targetId } from '../targets';

describe('codeTarget', () => {
  it('builds the embedded text and its hash for a code', () => {
    const t = codeTarget({ kind: 'industry', code: 'otr_trucking', label: 'Long-haul (OTR) trucking', description: null, synonyms: ['OTR'] });
    expect(t).toMatchObject({ kind: 'industry', key: 'otr_trucking', text: 'industry: Long-haul (OTR) trucking. Also called: OTR' });
    expect(t.hash).toHaveLength(64);
  });

  it('gives the same hash whatever order the synonyms come in', () => {
    const base = { kind: 'industry' as const, code: 'gambling', label: 'Gambling', description: null };
    expect(codeTarget({ ...base, synonyms: ['b', 'a'] }).hash).toBe(codeTarget({ ...base, synonyms: ['a', 'b'] }).hash);
  });
});

describe('fieldTarget', () => {
  it('builds the embedded text for a field', () => {
    expect(fieldTarget({ key: 'equipment.mileage', label: 'Mileage', question: 'Miles?', helpText: null })).toMatchObject({
      kind: 'field',
      text: 'Mileage. Miles?',
    });
  });
});

describe('targetId', () => {
  it('prefixes the key with its kind', () => {
    expect(targetId({ kind: 'field', key: 'guarantor.fico' })).toBe('field:guarantor.fico');
  });
});
