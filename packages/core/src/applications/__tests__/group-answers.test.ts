import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { groupAnswers } from '../group-answers';

const catalog: Pick<FieldDefinition, 'key' | 'tier'>[] = [
  { key: 'business.state', tier: 'core' },
  { key: 'business.industry', tier: 'core' },
  { key: 'business.trucks_operated', tier: 'extended' },
  { key: 'guarantor.fico', tier: 'core' },
  { key: 'guarantor.owns_home', tier: 'extended' },
  { key: 'credit.paynet', tier: 'core' },
  { key: 'deal.has_guarantor', tier: 'core' },
  { key: 'loan.amount', tier: 'core' },
  { key: 'equipment.type', tier: 'core' },
  { key: 'equipment.mileage', tier: 'extended' },
];

describe('groupAnswers', () => {
  it('groups core answers into named buckets and places extended fields under extended', () => {
    const grouped = groupAnswers(
      {
        'business.state': 'TX',
        'business.trucks_operated': 4,
        'guarantor.fico': 715,
        'guarantor.owns_home': true,
        'credit.paynet': 680,
        'deal.has_guarantor': true,
        'loan.amount': 120000,
        'equipment.type': 'excavators',
        'equipment.mileage': 95000,
        'business.null_ignored': null,
      },
      catalog,
    );

    expect(grouped).toEqual({
      business: { state: 'TX' },
      guarantor: { fico: 715 },
      credit: { paynet: 680 },
      loan: { has_guarantor: true, amount: 120000 },
      equipment: { type: 'excavators' },
      extended: {
        'business.trucks_operated': 4,
        'guarantor.owns_home': true,
        'equipment.mileage': 95000,
      },
    });
  });
});
