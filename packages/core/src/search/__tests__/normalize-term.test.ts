import { describe, expect, it } from 'vitest';
import { normalizeTerm } from '../normalize-term';

describe('normalizeTerm', () => {
  it('lowercases, trims and collapses spaces', () => {
    expect(normalizeTerm('  Long   Haul\tTrucking ')).toBe('long haul trucking');
  });

  it('strips surrounding punctuation and bullets but keeps inner punctuation', () => {
    expect(normalizeTerm('OTR.')).toBe('otr');
    expect(normalizeTerm('• Beauty/Tanning Salons;')).toBe('beauty/tanning salons');
    expect(normalizeTerm('"Trucking (Local & Long Haul)".')).toBe('trucking (local & long haul)');
  });

  it('does not stem: plurals stay different terms', () => {
    expect(normalizeTerm('Forklifts')).not.toBe(normalizeTerm('Forklift'));
  });

  it('gives the same result for spellings that differ only in case and spacing', () => {
    expect(normalizeTerm('MSBs')).toBe(normalizeTerm(' msbs '));
  });
});
