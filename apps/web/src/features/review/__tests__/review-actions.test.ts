import { describe, expect, it } from 'vitest';
import { actionsFor, commonActions } from '../review-actions';

describe('actionsFor', () => {
  it('offers what a rule’s card offers for each review status', () => {
    expect(actionsFor({ reviewStatus: 'pending' })).toEqual(['approve', 'reject']);
    expect(actionsFor({ reviewStatus: 'approved' })).toEqual(['unapprove', 'reject']);
    expect(actionsFor({ reviewStatus: 'edited' })).toEqual(['approve', 'reject']);
    expect(actionsFor({ reviewStatus: 'rejected' })).toEqual(['unreject']);
  });
});

describe('commonActions', () => {
  it('offers only what every selected rule allows on its own (D-061)', () => {
    expect(commonActions([{ reviewStatus: 'pending' }, { reviewStatus: 'pending' }])).toEqual(['approve', 'reject']);
    expect(commonActions([{ reviewStatus: 'pending' }, { reviewStatus: 'approved' }])).toEqual(['reject']);
    expect(commonActions([{ reviewStatus: 'pending' }, { reviewStatus: 'rejected' }])).toEqual([]);
    expect(commonActions([])).toEqual([]);
  });
});
