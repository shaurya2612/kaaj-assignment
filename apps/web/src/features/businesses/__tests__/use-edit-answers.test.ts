import { describe, expect, it } from 'vitest';
import { field } from '../../../../test/catalog';
import { changedAnswers } from '../use-edit-answers';

describe('changedAnswers', () => {
  it('sends changed answers, null for cleared ones, and nothing for unchanged ones', () => {
    const fields = [field('a.one', 'One', 'number'), field('a.two', 'Two', 'number'), field('a.three', 'Three', 'number'), field('a.four', 'Four', 'number')];
    const saved = { 'a.one': 1, 'a.two': 2, 'a.three': 3 };
    expect(changedAnswers(fields, saved, { 'a.one': 1, 'a.two': 20, 'a.three': null, 'a.four': 4 })).toEqual({ 'a.two': 20, 'a.three': null, 'a.four': 4 });
  });
});
