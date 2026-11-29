import { describe, expect, it } from 'vitest';
import { savedMessage } from '../use-follow-ups';

describe('savedMessage', () => {
  it('says how many lenders are being checked again, or that none are', () => {
    expect(savedMessage(1, true)).toBe('Answers saved. Checking 1 lender again…');
    expect(savedMessage(3, true)).toBe('Answers saved. Checking 3 lenders again…');
    expect(savedMessage(0, false)).toBe('Answers saved. They don’t change any lender’s answer for this request.');
  });
});
