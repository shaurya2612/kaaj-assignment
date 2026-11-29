import { describe, expect, it } from 'vitest';
import { failOnce } from '../fail-once';

const input = { extractionRunId: 'r', documentId: 'd', failOnce: 'llm-extract' as const };

describe('failOnce', () => {
  it('throws only for the chosen step, and only on its first attempt', () => {
    expect(() => failOnce(input, 'llm-extract', 0)).toThrow('llm-extract failed on purpose');
    expect(() => failOnce(input, 'llm-extract', 1)).not.toThrow();
    expect(() => failOnce(input, 'read-back', 0)).not.toThrow();
    expect(() => failOnce({ ...input, failOnce: null }, 'llm-extract', 0)).not.toThrow();
  });
});
