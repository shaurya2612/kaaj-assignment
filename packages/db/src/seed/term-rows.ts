/**
 * Turns the starting taxonomies into taxonomy_terms rows (D-037): each code's label, plus each
 * synonym. A synonym found in one of the entry's lender quotes is lender wording (`lender_pdf`);
 * any other synonym was added by us (`generated`).
 */
import { normalizeTerm, type TaxonomyKind, type TermSource } from '@lender-match/core';
import type { StartingData } from './starting-data';

export type TermRow = {
  kind: TaxonomyKind;
  term: string;
  termNormalized: string;
  industryCode: string | null;
  equipmentCode: string | null;
  source: TermSource;
};

type Entry = StartingData['industries'][number] | StartingData['equipmentTypes'][number];

function rowsFor(kind: TaxonomyKind, { value, sources }: Entry): TermRow[] {
  const quotes = sources.map((s) => normalizeTerm(s.quote));
  const row = (term: string, source: TermSource): TermRow => ({
    kind,
    term,
    termNormalized: normalizeTerm(term),
    industryCode: kind === 'industry' ? value.code : null,
    equipmentCode: kind === 'equipment' ? value.code : null,
    source,
  });
  return [
    row(value.label, 'label'),
    ...value.synonyms.map((s) => row(s, quotes.some((q) => q.includes(normalizeTerm(s))) ? 'lender_pdf' : 'generated')),
  ];
}

/** One row per distinct wording per taxonomy; a synonym equal to its own label is dropped. */
export function termRows(data: StartingData): TermRow[] {
  const all = [
    ...data.industries.flatMap((e) => rowsFor('industry', e)),
    ...data.equipmentTypes.flatMap((e) => rowsFor('equipment', e)),
  ];
  const seen = new Set<string>();
  return all.filter((r) => {
    const key = `${r.kind}:${r.termNormalized}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
