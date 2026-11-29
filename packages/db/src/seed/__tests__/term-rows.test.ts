import { describe, expect, it } from 'vitest';
import { loadStartingData, parseStartingData } from '../starting-data';
import { termRows } from '../term-rows';

const data = (synonyms: string[], quote = 'OTR') =>
  parseStartingData({
    fields: [],
    industries: [{ code: 'otr_trucking', label: 'Long-haul (OTR) trucking', synonyms, sources: [{ file: 'stearns_bank.md', quote }] }],
    equipmentTypes: [{ code: 'forklift', label: 'Forklift', sources: [] }],
  });

describe('termRows', () => {
  it('adds every label with source "label", pointing at the right code column', () => {
    const rows = termRows(data([]));
    expect(rows).toEqual([
      { kind: 'industry', term: 'Long-haul (OTR) trucking', termNormalized: 'long-haul (otr) trucking', industryCode: 'otr_trucking', equipmentCode: null, source: 'label' },
      { kind: 'equipment', term: 'Forklift', termNormalized: 'forklift', industryCode: null, equipmentCode: 'forklift', source: 'label' },
    ]);
  });

  it('marks synonyms found in a lender quote as lender wording, and the rest as generated', () => {
    const rows = termRows(data(['OTR', 'over the road']));
    expect(rows.filter((r) => r.kind === 'industry').map((r) => [r.term, r.source])).toEqual([
      ['Long-haul (OTR) trucking', 'label'],
      ['OTR', 'lender_pdf'],
      ['over the road', 'generated'],
    ]);
  });

  it('drops a synonym that normalises to its own label', () => {
    expect(termRows(data(['long-haul (OTR) trucking.'])).filter((r) => r.kind === 'industry')).toHaveLength(1);
  });

  it('covers the committed seed data with one row per wording', () => {
    const rows = termRows(loadStartingData());
    expect(new Set(rows.map((r) => `${r.kind}:${r.termNormalized}`)).size).toBe(rows.length);
    expect(rows.some((r) => r.term === 'MSBs' && r.source === 'lender_pdf')).toBe(true);
  });
});
