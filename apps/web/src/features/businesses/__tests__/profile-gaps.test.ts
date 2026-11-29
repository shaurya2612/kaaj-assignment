import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { profileGaps } from '../profile-gaps';

const fields = [
  field('credit.recent_contract_count', 'Recent equipment contracts', 'number', { scope: 'profile' }),
  field('credit.paynet', 'PayNet score', 'number', { scope: 'profile' }),
  field('guarantor.fico', 'Guarantor credit score', 'number', { scope: 'profile' }),
  field('business.state', 'State', 'select', { scope: 'profile' }),
];

describe('profileGaps', () => {
  it('lists required profile questions with no saved answer, skipping optional ones', () => {
    expect(profileGaps(fields, { 'business.state': 'TX' }, {}).map((f) => f.key)).toEqual(['credit.recent_contract_count', 'guarantor.fico']);
  });

  it('asks no guarantor questions for a deal without a personal guarantor', () => {
    expect(profileGaps(fields, { 'business.state': 'TX' }, { 'deal.has_guarantor': false }).map((f) => f.key)).toEqual(['credit.recent_contract_count']);
  });
});
