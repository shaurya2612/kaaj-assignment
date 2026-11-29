import { describe, expect, it } from 'vitest';
import type { FieldDefinition } from '../../fields/field-definition';
import { Policy } from '../../policy/policy';
import { buildVocabulary } from '../explain';
import { selectPrograms } from '../select-program';

const f = (key: string, label: string): FieldDefinition => ({
  key,
  label,
  question: `${label}?`,
  helpText: null,
  inputType: 'number',
  unit: null,
  optionsSource: null,
  options: null,
  validation: null,
  tier: 'core',
  scope: 'profile',
  enrichableFrom: [],
  derivedFrom: null,
  askWhen: null,
  createdFromDocumentId: null,
});

const catalogList = [f('guarantor.fico', 'Guarantor credit score'), f('credit.paynet', 'PayNet MasterScore')];
const catalog = new Map(catalogList.map((x) => [x.key, x]));
const taxonomy = { industries: [], equipmentTypes: [] };
const vocab = buildVocabulary(catalogList, taxonomy);

describe('selectPrograms', () => {
  const tiered = Policy.parse({
    lender: { slug: 'apex', name: 'Apex' },
    programs: [
      { key: 'a', name: 'Standard A', rank: 1 },
      { key: 'b', name: 'Standard B', rank: 2 },
    ],
    rules: [
      { program: 'a', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' },
      { program: 'a', operator: 'min', field: 'credit.paynet', value: 660, severity: 'hard' },
      { program: 'b', operator: 'min', field: 'guarantor.fico', value: 670, severity: 'hard' },
    ],
  });

  it('picks bestConfirmed and surfaces a higher-ranked pendingBetter program (D-078)', () => {
    const res = selectPrograms(tiered, { features: { 'guarantor.fico': 710 }, taxonomy, catalog }, vocab);
    expect(res.status).toBe('eligible');
    expect(res.eligible).toBe(true);
    expect(res.provisional).toBe(false);
    expect(res.bestConfirmed?.key).toBe('b');
    expect(res.pendingBetter).toMatchObject({ key: 'a', missingFields: ['credit.paynet'] });
    expect(res.summary).toContain('Standard B');
    expect(res.summary).toContain('Standard A');
  });

  it('marks needs_info with eligible=false and provisional fitScore when only pending programs remain', () => {
    const res = selectPrograms(tiered, { features: {}, taxonomy, catalog }, vocab);
    expect(res.status).toBe('needs_info');
    expect(res.eligible).toBe(false);
    expect(res.provisional).toBe(true);
    expect(res.pendingBetter?.key).toBe('a');
    expect(res.summary).toContain('We need 2 more answers');
  });

  it('marks ineligible with fitScore=0 and closest program failure reasons when all programs fail', () => {
    const res = selectPrograms(tiered, { features: { 'guarantor.fico': 620, 'credit.paynet': 600 }, taxonomy, catalog }, vocab);
    expect(res.status).toBe('ineligible');
    expect(res.eligible).toBe(false);
    expect(res.fitScore).toBe(0);
    expect(res.criteria.some((c) => c.outcome === 'fail')).toBe(true);
  });

  it('returns ineligible with a plain reason when zero candidate programs apply (e.g. corp-only on guarantor-only lender)', () => {
    const pgOnly = Policy.parse({
      lender: { slug: 'pg-lender', name: 'PG Lender' },
      programs: [{ key: 'pg', name: 'Standard PG', rank: 1, appliesWhen: { '==': [{ var: 'deal.has_guarantor' }, true] } }],
      rules: [{ program: 'pg', operator: 'min', field: 'guarantor.fico', value: 700, severity: 'hard' }],
    });
    const res = selectPrograms(pgOnly, { features: { 'deal.has_guarantor': false }, taxonomy, catalog }, vocab);
    expect(res.status).toBe('ineligible');
    expect(res.eligible).toBe(false);
    expect(res.fitScore).toBe(0);
    expect(res.summary).toBe('No programs apply to this deal.');
  });
});
