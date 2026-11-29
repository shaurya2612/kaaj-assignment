import { describe, expect, it } from 'vitest';
import { commonRun, containsWords, wordOverlap, words, wordString } from '../text-match';

describe('words', () => {
  it('lowercases, unifies dashes, drops thousands separators and surrounding punctuation', () => {
    expect(words('Minimum FICO: 720.  Max $350,000 – 24–72 months.')).toEqual(['minimum', 'fico', '720', 'max', '$350000', '24-72', 'months']);
  });

  it('keeps decimals, percentages and signs on numbers', () => {
    expect(words('Private party +0.75%; ratio 0.6.')).toEqual(['private', 'party', '+0.75%', 'ratio', '0.6']);
  });
});

describe('wordString', () => {
  it('pads with spaces so includes only matches whole words', () => {
    expect(wordString('FICO 720')).toBe(' fico 720 ');
  });
});

describe('containsWords', () => {
  it('matches across line breaks and spacing, but only whole words', () => {
    expect(containsWords('Minimum FICO\n720 for all tiers.', 'minimum fico 720')).toBe(true);
    expect(containsWords('FICO 7200', 'FICO 720')).toBe(false);
  });

  it('never matches an empty part', () => {
    expect(containsWords('anything', ' .. ')).toBe(false);
  });
});

describe('commonRun', () => {
  it('is the longest run of consecutive shared words', () => {
    expect(commonRun(['sale-leasebacks', 'are', 'not', 'offered'], ['over', '12', 'not', 'offered'])).toBe(2);
    expect(commonRun(['a', 'b', 'c'], ['x', 'a', 'b', 'c', 'y'])).toBe(3);
    expect(commonRun([], ['a'])).toBe(0);
  });
});

describe('wordOverlap', () => {
  it('is the share of the part found in the whole, counting repeats once each', () => {
    expect(wordOverlap(['a', 'b', 'c', 'd'], ['d', 'c', 'a'])).toBe(0.75);
    expect(wordOverlap(['a', 'a'], ['a'])).toBe(0.5);
    expect(wordOverlap([], ['a'])).toBe(0);
  });
});
