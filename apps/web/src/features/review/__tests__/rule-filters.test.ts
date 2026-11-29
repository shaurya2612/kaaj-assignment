import { describe, expect, it } from 'vitest';
import { VERSION } from '../../../../test/version';
import { checkStateOf, EVERY_DEAL, filterCount, matchesFilters, NO_FILTERS, programOf, toggle } from '../rule-filters';

const [fico, amount, state] = VERSION.rules as [typeof VERSION.rules[0], typeof VERSION.rules[0], typeof VERSION.rules[0]];
const ids = (f: typeof NO_FILTERS) => VERSION.rules.filter((r) => matchesFilters(r, f)).map((r) => r.id);

describe('matchesFilters', () => {
  it('shows everything with no filters', () => {
    expect(ids(NO_FILTERS)).toEqual(['r1', 'r2', 'r3']);
  });

  it('narrows by each group, and by all groups together', () => {
    expect(ids({ ...NO_FILTERS, programs: [EVERY_DEAL] })).toEqual(['r2', 'r3']);
    expect(ids({ ...NO_FILTERS, programs: ['est'] })).toEqual(['r1']);
    expect(ids({ ...NO_FILTERS, statuses: ['pending'] })).toEqual(['r1', 'r2']);
    expect(ids({ ...NO_FILTERS, checks: ['clear'] })).toEqual(['r1', 'r3']);
    expect(ids({ ...NO_FILTERS, severities: ['soft'] })).toEqual([]);
    expect(ids({ ...NO_FILTERS, statuses: ['pending'], checks: ['clear'] })).toEqual(['r1']);
  });
});

describe('programOf', () => {
  it('names rules for every deal by a key of their own', () => {
    expect(programOf(fico)).toBe('est');
    expect(programOf(state)).toBe(EVERY_DEAL);
  });
});

describe('checkStateOf', () => {
  it('counts the checks’ flags, not the reading’s own notes', () => {
    expect(checkStateOf(amount)).toBe('flagged');
    expect(checkStateOf({ flags: [{ code: 'model_note', message: 'A note.' }] })).toBe('clear');
  });
});

describe('filterCount', () => {
  it('counts every ticked choice', () => {
    expect(filterCount({ ...NO_FILTERS, programs: ['a', 'b'], checks: ['clear'] })).toBe(3);
  });
});

describe('toggle', () => {
  it('ticks and unticks one choice', () => {
    const on = toggle(NO_FILTERS, 'statuses', 'pending', true);
    expect(on.statuses).toEqual(['pending']);
    expect(toggle(on, 'statuses', 'pending', false).statuses).toEqual([]);
  });
});
