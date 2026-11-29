import { describe, expect, it } from 'vitest';
import { buildCatalog } from '@/lib/catalog';
import { FIELDS, TAXONOMY } from '../../../../test/catalog';
import { rule } from '../../../../test/version';
import { matchesSearch, searchText } from '../rule-search';

const catalog = buildCatalog(FIELDS, TAXONOMY);
const fico = rule({ id: 'r1', operator: 'min', field: 'guarantor.fico', value: 680, severity: 'hard', program: 'est', source: { page: 1, quote: 'Minimum FICO 680.' } });

describe('matchesSearch', () => {
  it('matches the rule’s words, its sentence from the policy and its program, whatever the case', () => {
    expect(matchesSearch(fico, 'credit score', catalog, 'Established Practice')).toBe(true);
    expect(matchesSearch(fico, 'FICO 680', catalog, null)).toBe(true);
    expect(matchesSearch(fico, 'established', catalog, 'Established Practice')).toBe(true);
  });

  it('needs every word typed, and an empty search matches everything', () => {
    expect(matchesSearch(fico, 'credit amount', catalog, null)).toBe(false);
    expect(matchesSearch(fico, '   ', catalog, null)).toBe(true);
  });
});

describe('searchText', () => {
  it('includes the plain sentence the Final review shows', () => {
    expect(searchText(fico, catalog, null)).toContain('must be at least 680');
  });
});
