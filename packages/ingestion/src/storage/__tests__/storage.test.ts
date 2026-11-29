import { describe, expect, it } from 'vitest';
import { assertStorageKey, policyPdfKey } from '../storage';

describe('assertStorageKey', () => {
  it('accepts relative lowercase paths', () => {
    expect(() => assertStorageKey('policies/ab12.pdf')).not.toThrow();
  });

  it.each(['../etc/passwd', 'policies/../x', '/abs/path', 'Policies/A.pdf', 'a//b', ''])('rejects %j', (key) => {
    expect(() => assertStorageKey(key)).toThrow(/invalid storage key/);
  });
});

describe('policyPdfKey', () => {
  it('is content-addressed by sha256', () => {
    expect(policyPdfKey('abc123')).toBe('policies/abc123.pdf');
  });
});
