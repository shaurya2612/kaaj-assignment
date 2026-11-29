import { describe, expect, it } from 'vitest';
import { errorMessage } from '../error-message';

describe('errorMessage', () => {
  it("keeps only the message from Hatchet's JSON error string", () => {
    expect(errorMessage(new Error(JSON.stringify({ message: 'document not found', stack: 'at …' })))).toBe('document not found');
    expect(errorMessage(JSON.stringify({ message: 'boom' }))).toBe('boom');
  });

  it('returns plain messages and other values as they are', () => {
    expect(errorMessage(new Error('plain'))).toBe('plain');
    expect(errorMessage('{"no":"message"}')).toBe('{"no":"message"}');
    expect(errorMessage(42)).toBe('42');
  });
});
