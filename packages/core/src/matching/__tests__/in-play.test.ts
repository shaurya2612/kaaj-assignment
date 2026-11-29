import { describe, expect, it } from 'vitest';
import { inPlayStatus, isFieldAsked } from '../in-play';

describe('inPlayStatus', () => {
  const bkDateField = { askWhen: { '==': [{ var: 'guarantor.has_bankruptcy' }, true] } };

  it('always keeps fields with no askWhen in play', () => {
    expect(inPlayStatus({ askWhen: null }, {})).toEqual({ state: 'in_play' });
    expect(isFieldAsked({ askWhen: null }, {})).toBe(true);
  });

  it('returns not_in_play when askWhen is false, and unknown when prerequisites are missing', () => {
    expect(inPlayStatus(bkDateField, { 'guarantor.has_bankruptcy': false })).toEqual({ state: 'not_in_play' });
    expect(isFieldAsked(bkDateField, { 'guarantor.has_bankruptcy': false })).toBe(false);
    expect(inPlayStatus(bkDateField, {})).toEqual({
      state: 'unknown',
      missingFields: ['guarantor.has_bankruptcy'],
    });
    expect(inPlayStatus(bkDateField, { 'guarantor.has_bankruptcy': true })).toEqual({ state: 'in_play' });
  });
});
