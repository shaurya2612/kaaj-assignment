import { describe, expect, it } from 'vitest';
import { loadStartingData, seedStartingData } from '@lender-match/db';
import { useTestDb } from '../../../../../packages/db/test/helpers';
import { validateAnswers } from '../validate-answers';

describe('validateAnswers', () => {
  const db = useTestDb();

  it('validates against active field definitions and throws ValidationError on invalid input', async () => {
    await seedStartingData(db, loadStartingData());
    const valid = await validateAnswers(db, { 'business.state': 'TX', 'guarantor.fico': 720, 'credit.paynet': null }, 'profile');
    expect(valid.set).toEqual({ 'business.state': 'TX', 'guarantor.fico': 720 });
    expect(valid.clear).toEqual(['credit.paynet']);

    await expect(validateAnswers(db, { 'guarantor.fico': 100 }, 'profile')).rejects.toMatchObject({
      name: 'ValidationError',
      fields: [{ path: 'body.answers.guarantor.fico', message: 'Enter a number from 300 to 850.' }],
    });
  });
});
