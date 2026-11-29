import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { fieldControlId, useFormCheck } from '../use-form-check';

describe('useFormCheck', () => {
  it('blocks saving with each problem, clears one when it changes, and can flag given questions', () => {
    const { result } = renderHook(() => useFormCheck());
    const fields = [field('guarantor.fico', 'Guarantor credit score', 'number', { validation: { min: 300, max: 850 } }), field('loan.amount', 'Loan amount', 'currency')];
    let ok = true;
    act(() => { ok = result.current.check(fields, { 'guarantor.fico': 900 }); });
    expect(ok).toBe(false);
    expect(result.current.errors).toEqual({ 'guarantor.fico': 'Enter a number from 300 to 850.', 'loan.amount': 'Answer this question.' });
    act(() => result.current.clear('loan.amount'));
    expect(result.current.count).toBe(1);
    act(() => result.current.flag(['loan.amount'], 'Lenders need this answer.'));
    expect(result.current.errors).toEqual({ 'loan.amount': 'Lenders need this answer.' });
  });

  it('names controls the way FieldInput does', () => {
    expect(fieldControlId('guarantor.fico')).toBe('field-guarantor-fico');
  });
});
