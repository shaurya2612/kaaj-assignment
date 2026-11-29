import { describe, expect, it } from 'vitest';
import { answerProblem, numberRange } from '../answer-rules';

const today = new Date('2026-11-29T12:00:00Z');
const num = (validation: Record<string, unknown> | null, inputType: 'number' | 'currency' = 'number') => ({ inputType, validation }) as never;

describe('answerProblem', () => {
  it('keeps a credit score within the base FICO range of 300 to 850', () => {
    const fico = num({ min: 300, max: 850, integer: true });
    expect(answerProblem(fico, 851, today)).toBe('Enter a number from 300 to 850.');
    expect(answerProblem(fico, 299, today)).toBe('Enter a number from 300 to 850.');
    expect(answerProblem(fico, 715.5, today)).toBe('Enter a whole number.');
    expect(answerProblem(fico, 850, today)).toBeNull();
  });

  it('keeps a PayNet score within 0 to 800', () => {
    const paynet = num({ min: 0, max: 800, integer: true });
    expect(answerProblem(paynet, 801, today)).toBe('Enter a number from 0 to 800.');
    expect(answerProblem(paynet, 800, today)).toBeNull();
  });

  it('never accepts a negative number or amount, even when a field sets no minimum', () => {
    expect(answerProblem(num(null), -1, today)).toBe('Enter a number of 0 or more.');
    expect(answerProblem(num({ min: 1 }, 'currency'), 0, today)).toBe('Enter an amount of at least $1.');
    expect(answerProblem(num(null), 0, today)).toBeNull();
  });

  it('allows a model year up to next year', () => {
    const year = num({ min: 1900, maxFromCurrentYear: 1, integer: true });
    expect(answerProblem(year, 2027, today)).toBeNull();
    expect(answerProblem(year, 2028, today)).toBe('Enter a number from 1900 to 2027.');
  });

  it('refuses dates in the future and dates that are not real', () => {
    const date = { inputType: 'date', validation: null } as never;
    expect(answerProblem(date, '2026-11-30', today)).toBe('This date can’t be in the future.');
    expect(answerProblem(date, '2026-11-29', today)).toBeNull();
    expect(answerProblem(date, '2026-02-30', today)).toBe('Enter a full date: day, month and year.');
    expect(answerProblem(date, 'last year', today)).toBe('Enter a full date: day, month and year.');
  });

  it('leaves blanks to the required check, and asks for Yes or No on a yes/no question', () => {
    expect(answerProblem(num(null), null, today)).toBeNull();
    expect(answerProblem({ inputType: 'boolean', validation: null } as never, 'yes', today)).toBe('Choose Yes or No.');
  });
});

describe('numberRange', () => {
  it('defaults the minimum to 0 and works out a limit relative to the year', () => {
    expect(numberRange(num(null), today)).toEqual({ min: 0, max: null });
    expect(numberRange(num({ min: 1900, maxFromCurrentYear: 1 }), today)).toEqual({ min: 1900, max: 2027 });
  });
});
