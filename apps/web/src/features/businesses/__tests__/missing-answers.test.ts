import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { missingForCheck } from '../missing-answers';

describe('missingForCheck', () => {
  it('finds the required answers a check would stop on, profile and deal alike', () => {
    const fields = [
      field('credit.recent_contract_count', 'Recent equipment contracts', 'number', { scope: 'profile' }),
      field('loan.is_sale_leaseback', 'Sale-leaseback or cash-out', 'boolean', { scope: 'deal' }),
      field('loan.amount', 'Loan amount', 'currency', { scope: 'deal' }),
      field('credit.paynet', 'PayNet score', 'number', { scope: 'profile' }),
    ];
    expect(missingForCheck(fields, { 'loan.amount': 90000 }).map((f) => f.key)).toEqual(['credit.recent_contract_count', 'loan.is_sale_leaseback']);
  });
});
