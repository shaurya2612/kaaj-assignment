import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { buildTaxonomyIndex } from '../compile';
import { matchTaxonomyCode, taxonomyIndexFor, taxonomyNodesFor } from '../taxonomy-match';

const taxonomy = {
  industries: [
    { code: 'transportation', label: 'Transportation', parent: null, synonyms: [], description: null },
    { code: 'trucking', label: 'Trucking', parent: 'transportation', synonyms: [], description: null },
    { code: 'otr_trucking', label: 'OTR Trucking', parent: 'trucking', synonyms: [], description: null },
    { code: 'healthcare', label: 'Healthcare', parent: null, synonyms: [], description: null },
    { code: 'dental_practice', label: 'Dental practice', parent: 'healthcare', synonyms: [], description: null },
  ],
  equipmentTypes: [],
};

const catalog = new Map<string, FieldDefinition>([
  [
    'business.industry',
    {
      key: 'business.industry',
      label: 'Industry',
      question: 'Industry?',
      helpText: null,
      inputType: 'select',
      unit: null,
      optionsSource: 'taxonomy:industry',
      options: null,
      validation: null,
      tier: 'core',
      scope: 'profile',
      enrichableFrom: [],
      derivedFrom: null,
      askWhen: null,
      createdFromDocumentId: null,
    },
  ],
]);

describe('matchTaxonomyCode', () => {
  it('matches exact and child codes, rejects unrelated, and marks ancestors ambiguous with or without index', () => {
    const idx = buildTaxonomyIndex(taxonomy);
    expect(taxonomyNodesFor('business.industry', catalog, taxonomy)).toBe(taxonomy.industries);
    expect(taxonomyIndexFor('business.industry', catalog, idx)).toBe(idx.industries);

    for (const index of [undefined, idx.industries]) {
      expect(matchTaxonomyCode('otr_trucking', ['trucking'], taxonomy.industries, index)).toBe('match');
      expect(matchTaxonomyCode('dental_practice', ['healthcare'], taxonomy.industries, index)).toBe('match');
      expect(matchTaxonomyCode('healthcare', ['trucking'], taxonomy.industries, index)).toBe('no_match');
      expect(matchTaxonomyCode('trucking', ['otr_trucking'], taxonomy.industries, index)).toBe('ambiguous');
    }
  });
});
