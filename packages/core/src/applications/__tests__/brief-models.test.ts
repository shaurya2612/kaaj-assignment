import { describe, expect, it } from 'vitest';
import { toBriefModels } from '../brief-models';

describe('toBriefModels', () => {
  it('maps flat answers onto typed brief models with extended attributes in extra', () => {
    const models = toBriefModels({
      'business.industry': 'excavation',
      'business.state': 'TX',
      'business.start_date': '2020-01-01',
      'business.annual_revenue': 1500000,
      'business.trucks_operated': 3,
      'guarantor.fico': 720,
      'guarantor.owns_home': true,
      'credit.paynet': 690,
      'deal.has_guarantor': true,
      'loan.amount': 95000,
      'loan.term_months': 48,
      'equipment.type': 'excavators',
      'equipment.year': 2022,
      'equipment.mileage': 12000,
    });

    expect(models.business).toEqual({
      industry: 'excavation',
      state: 'TX',
      startDate: '2020-01-01',
      annualRevenue: 1500000,
      extra: { 'business.trucks_operated': 3 },
    });
    expect(models.guarantor.fico).toBe(720);
    expect(models.guarantor.extra).toEqual({ 'guarantor.owns_home': true });
    expect(models.credit.paynet).toBe(690);
    expect(models.loan).toMatchObject({
      hasGuarantor: true,
      amount: 95000,
      termMonths: 48,
      equipmentType: 'excavators',
      equipmentYear: 2022,
      extra: { 'equipment.mileage': 12000 },
    });
  });
});
