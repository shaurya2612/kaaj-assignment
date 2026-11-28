import { OPERATORS } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { operatorReference } from '../operators';

describe('operatorReference', () => {
  it('describes every operator, one per line', () => {
    const lines = operatorReference().split('\n');
    expect(lines.map((l) => l.match(/`(\w+)`/)?.[1])).toEqual([...OPERATORS]);
  });
});
