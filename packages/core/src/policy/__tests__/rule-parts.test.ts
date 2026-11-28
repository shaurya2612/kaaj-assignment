import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { RuleCommon, SourceRef } from '../rule-parts';

const Common = z.object(RuleCommon);

describe('RuleCommon', () => {
  it('fills defaults: no condition, whenMissing unknown, pending review, no flags, no confidence or terms', () => {
    expect(Common.parse({ program: null, severity: 'hard' })).toEqual({
      program: null,
      appliesWhen: null,
      whenMissing: 'unknown',
      severity: 'hard',
      message: null,
      source: null,
      reviewStatus: 'pending',
      confidence: null,
      terms: [],
      flags: [],
    });
  });

  it('keeps confidence within 0–100 (D-038)', () => {
    expect(Common.parse({ program: null, severity: 'hard', confidence: 85 }).confidence).toBe(85);
    expect(Common.safeParse({ program: null, severity: 'hard', confidence: 101 }).success).toBe(false);
  });

  it('accepts whenMissing pass for "no bankruptcy in 7 years", and rejects anything else (D-029)', () => {
    expect(Common.parse({ program: null, severity: 'hard', whenMissing: 'pass' }).whenMissing).toBe('pass');
    expect(Common.safeParse({ program: null, severity: 'hard', whenMissing: 'maybe' }).success).toBe(false);
  });

  it('rejects disallowed JSONLogic in appliesWhen', () => {
    expect(Common.safeParse({ program: null, severity: 'hard', appliesWhen: { reduce: [[1], 0] } }).success).toBe(false);
  });
});

describe('SourceRef', () => {
  it('needs a page from 1 and a non-empty quote', () => {
    expect(SourceRef.safeParse({ page: 1, quote: 'FICO 725 710 700' }).success).toBe(true);
    expect(SourceRef.safeParse({ page: 0, quote: 'x' }).success).toBe(false);
    expect(SourceRef.safeParse({ page: 1, quote: '' }).success).toBe(false);
  });
});
