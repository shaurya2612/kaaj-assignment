import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { answersFor } from '../use-create-request';

describe('answersFor', () => {
  it('keeps only the given answers for the listed questions', () => {
    const fields = [field('loan.amount', 'Loan amount', 'currency'), field('loan.term_months', 'Term', 'number')];
    expect(answersFor(fields, { 'loan.amount': 90000, 'guarantor.fico': 700 })).toEqual({ 'loan.amount': 90000 });
  });
});
