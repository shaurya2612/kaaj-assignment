import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FieldDefinition } from '../../fields/field-definition';
import { EquipmentType, Industry } from '../../fields/taxonomy';
import { Policy } from '../../policy/policy';
import { evaluatePolicy } from '../evaluate-policy';
import { lenderFollowUps } from '../follow-ups';
import { rankNextQuestions } from '../next-questions';
import { rankMatchResults } from '../rank-results';
import type { FeatureMap } from '../types';

const SEED_DIR = fileURLToPath(new URL('../../../../db/seed-data', import.meta.url));
const readJson = (rel: string): unknown => JSON.parse(readFileSync(`${SEED_DIR}/${rel}`, 'utf8'));

type SeedFile = {
  policy: unknown;
  decisions: { clause: number }[];
  fields: unknown[];
};

const stripSources = (arr: unknown[]) =>
  arr.map((entry) => {
    const { sources: _s, ...rest } = entry as Record<string, unknown>;
    return rest;
  });

const startingFields = stripSources(readJson('field-definitions.json') as unknown[]).map((f) => FieldDefinition.parse(f));
const industries = stripSources(readJson('industries.json') as unknown[]).map((i) => Industry.parse(i));
const equipmentTypes = stripSources(readJson('equipment-types.json') as unknown[]).map((e) => EquipmentType.parse(e));
const taxonomy = { industries, equipmentTypes };

function loadLender(slug: string): { policy: Policy; fields: FieldDefinition[] } {
  const raw = readJson(`lenders/${slug}.json`) as SeedFile;
  const parsed = Policy.parse(raw.policy);
  const resolvedIndices = new Set(raw.decisions.map((d) => d.clause));
  return {
    policy: {
      ...parsed,
      unmapped: parsed.unmapped.filter((_, i) => !resolvedIndices.has(i)),
    },
    fields: raw.fields.map((f) => FieldDefinition.parse(f)),
  };
}

const LENDER_SLUGS = [
  'stearns-bank',
  'apex-commercial-capital',
  'advantage-financing',
  'citizens-bank',
  'falcon-equipment-finance',
] as const;

const loaded = Object.fromEntries(LENDER_SLUGS.map((s) => [s, loadLender(s)])) as Record<
  (typeof LENDER_SLUGS)[number],
  ReturnType<typeof loadLender>
>;

const catalog = (() => {
  const byKey = new Map<string, FieldDefinition>();
  for (const f of startingFields) byKey.set(f.key, f);
  for (const l of Object.values(loaded)) {
    for (const f of l.fields) byKey.set(f.key, f);
  }
  return [...byKey.values()];
})();

const AS_OF = '2026-11-29';

const riveraExcavation: FeatureMap = {
  'business.industry': 'construction',
  'business.state': 'TX',
  'business.start_date': '2020-01-01',
  'business.annual_revenue': 1200000,
  'deal.has_guarantor': true,
  'guarantor.fico': 715,
  'guarantor.has_bankruptcy': false,
  'guarantor.has_judgments': false,
  'guarantor.has_foreclosures': false,
  'guarantor.has_repossessions': false,
  'guarantor.has_tax_liens': false,
  'guarantor.has_collections_last_3y': false,
  'guarantor.is_us_citizen': true,
  'credit.paynet': 680,
  'credit.largest_comparable_credit': 120000,
  'credit.recent_contract_count': 2,
  'loan.amount': 120000,
  'loan.term_months': 48,
  'loan.is_sale_leaseback': false,
  'equipment.type': 'construction_equipment_heavy',
  'equipment.year': 2021,
  'equipment.is_private_party': false,
};

function evalAll(answers: FeatureMap) {
  return LENDER_SLUGS.map((slug) =>
    evaluatePolicy({
      lenderId: slug,
      policyVersionId: `v-${slug}`,
      policy: loaded[slug].policy,
      answers,
      asOf: AS_OF,
      taxonomy,
      catalog,
    }),
  );
}

describe('seed lender scenarios', () => {
  it('evaluates Rivera Excavation across all 5 seed lenders and ranks results', () => {
    const matches = Object.fromEntries(evalAll(riveraExcavation).map((m) => [m.lenderId, m]));

    expect(matches['stearns-bank']!.status).toBe('eligible');
    expect(matches['stearns-bank']!.bestConfirmed?.key).toBe('tier_2');

    expect(matches['apex-commercial-capital']!.status).toBe('eligible');
    expect(matches['apex-commercial-capital']!.bestConfirmed?.key).toBe('standard_a');

    expect(matches['advantage-financing']!.status).toBe('ineligible');
    expect(matches['falcon-equipment-finance']!.status).toBe('eligible');
    expect(matches['falcon-equipment-finance']!.bestConfirmed?.key).toBe('standard');

    expect(matches['citizens-bank']!.status).toBe('eligible');
    expect(matches['citizens-bank']!.bestConfirmed?.key).toBe('tier3_full_financials');

    const ranked = rankMatchResults(Object.values(matches));
    expect(ranked.at(-1)!.lenderId).toBe('advantage-financing');
    expect(ranked.slice(0, 4).every((m) => m.eligible)).toBe(true);
  });

  it('uses Stearns "If no Paynet" fallback, marks Apex/Falcon pending, and ranks PayNet #1', () => {
    const noPaynet = { ...riveraExcavation, 'credit.paynet': null };
    const matches = evalAll(noPaynet);
    const byId = Object.fromEntries(matches.map((m) => [m.lenderId, m]));

    expect(byId['stearns-bank']!.status).toBe('eligible');
    expect(byId['stearns-bank']!.bestConfirmed?.key).toBe('tier_3');

    expect(byId['apex-commercial-capital']!.status).toBe('needs_info');
    expect(byId['apex-commercial-capital']!.eligible).toBe(false);
    expect(byId['apex-commercial-capital']!.pendingBetter?.key).toBe('standard_a');
    expect(byId['apex-commercial-capital']!.missingFields).toContain('credit.paynet');

    expect(byId['falcon-equipment-finance']!.status).toBe('needs_info');
    expect(byId['falcon-equipment-finance']!.missingFields).toContain('credit.paynet');

    const policies = LENDER_SLUGS.map((slug) => ({ lenderId: slug, policy: loaded[slug].policy }));
    const next = rankNextQuestions({ matches, policies, features: noPaynet, catalog, taxonomy });
    expect(next[0]!.field).toBe('credit.paynet');
  });

  it('surfaces a pending better Apex Medical A tier beside confirmed Standard B and suggests years_licensed', () => {
    const medicalDeal: FeatureMap = {
      ...riveraExcavation,
      'business.industry': 'dental_practice',
      'business.start_date': '2022-01-01',
      'guarantor.fico': 730,
      'loan.amount': 80000,
      'credit.largest_comparable_credit': 80000,
      'equipment.type': 'janitorial_equipment',
      'equipment.year': 2024,
    };

    const apex = evaluatePolicy({
      lenderId: 'apex-commercial-capital',
      policyVersionId: 'v-apex',
      policy: loaded['apex-commercial-capital'].policy,
      answers: medicalDeal,
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(apex.status).toBe('eligible');
    expect(apex.bestConfirmed?.key).toBe('standard_b');
    expect(apex.pendingBetter?.key).toBe('medical_a');
    expect(apex.pendingBetter?.missingFields).toContain('guarantor.years_licensed');

    const followUps = lenderFollowUps({
      policy: loaded['apex-commercial-capital'].policy,
      features: medicalDeal,
      catalog,
      taxonomy,
    });
    expect(followUps.map((q) => q.field)).toContain('guarantor.years_licensed');
  });

  it('handles Advantage+ 0-program policy and parent trucking exclusion', () => {
    const smallNonTrucking: FeatureMap = {
      ...riveraExcavation,
      'loan.amount': 50000,
      'guarantor.industry_experience_years': 5,
    };
    const advPass = evaluatePolicy({
      lenderId: 'advantage-financing',
      policyVersionId: 'v-adv',
      policy: loaded['advantage-financing'].policy,
      answers: smallNonTrucking,
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(advPass.status).toBe('eligible');
    expect(advPass.bestConfirmed?.key).toBe('default');

    const advTrucking = evaluatePolicy({
      lenderId: 'advantage-financing',
      policyVersionId: 'v-adv',
      policy: loaded['advantage-financing'].policy,
      answers: { ...smallNonTrucking, 'business.industry': 'otr_trucking' },
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(advTrucking.status).toBe('ineligible');
  });

  it('treats open bankruptcy as needs_info with discharge date for Stearns/Falcon and ineligible for Advantage+', () => {
    const openBk = { ...riveraExcavation, 'guarantor.has_bankruptcy': true, 'guarantor.bankruptcy_discharge_date': null };
    const byId = Object.fromEntries(evalAll(openBk).map((m) => [m.lenderId, m]));

    expect(byId['stearns-bank']!.status).toBe('needs_info');
    expect(byId['stearns-bank']!.missingFields).toContain('guarantor.bankruptcy_discharge_date');
    expect(byId['falcon-equipment-finance']!.status).toBe('needs_info');
    expect(byId['falcon-equipment-finance']!.missingFields).toContain('guarantor.bankruptcy_discharge_date');
    expect(byId['advantage-financing']!.status).toBe('ineligible');
  });

  it('returns needs_info when applicant picks an ancestor group code (trucking vs otr_trucking)', () => {
    const broadTrucking = { ...riveraExcavation, 'business.industry': 'trucking' };
    const stearns = evaluatePolicy({
      lenderId: 'stearns-bank',
      policyVersionId: 'v-stearns',
      policy: loaded['stearns-bank'].policy,
      answers: broadTrucking,
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(stearns.status).toBe('needs_info');
    expect(stearns.missingFields).toContain('business.industry');
  });

  it('fails Citizens lookup terms above table maximum or not offered', () => {
    const tooLong = evaluatePolicy({
      lenderId: 'citizens-bank',
      policyVersionId: 'v-citizens',
      policy: loaded['citizens-bank'].policy,
      answers: { ...riveraExcavation, 'loan.term_months': 60 },
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(tooLong.status).toBe('ineligible');
    expect(tooLong.criteria.some((c) => c.outcome === 'fail' && c.message.includes('48 months'))).toBe(true);

    const tooOld = evaluatePolicy({
      lenderId: 'citizens-bank',
      policyVersionId: 'v-citizens',
      policy: loaded['citizens-bank'].policy,
      answers: { ...riveraExcavation, 'equipment.year': 2005, 'loan.term_months': 24 },
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(tooOld.status).toBe('ineligible');
    expect(tooOld.criteria.some((c) => c.outcome === 'fail' && c.message.includes('not offered'))).toBe(true);
  });

  it('enforces Falcon trucking overlay (5-year TIB and 6-year reefer limit)', () => {
    const falconOtr = evaluatePolicy({
      lenderId: 'falcon-equipment-finance',
      policyVersionId: 'v-falcon',
      policy: loaded['falcon-equipment-finance'].policy,
      answers: {
        ...riveraExcavation,
        'business.industry': 'otr_trucking',
        'business.start_date': '2022-01-01',
        'business.trucks_operated': 6,
        'equipment.type': 'reefer_trailer',
        'equipment.year': 2019,
      },
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(falconOtr.status).toBe('ineligible');
    expect(falconOtr.criteria.some((c) => c.field === 'business.years_in_business' && c.outcome === 'fail' && c.limit === 5)).toBe(true);
    expect(falconOtr.criteria.some((c) => c.field === 'equipment.age_years' && c.outcome === 'fail' && c.limit === 6)).toBe(true);
  });

  it('evaluates Stearns Comp Debt with Kleene 3-valued or when recent_contract_count is blank', () => {
    const { 'credit.recent_contract_count': _omit, ...withoutContracts } = riveraExcavation;
    const stearns = evaluatePolicy({
      lenderId: 'stearns-bank',
      policyVersionId: 'v-stearns',
      policy: loaded['stearns-bank'].policy,
      answers: withoutContracts,
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(stearns.status).toBe('eligible');
    expect(stearns.bestConfirmed?.key).toBe('tier_2');
  });

  it('reports missing equipment.mileage (not loan.term_months) on Citizens Class 8 truck lookup', () => {
    const class8NoMileage: FeatureMap = {
      ...riveraExcavation,
      'equipment.type': 'class_8_truck',
      'equipment.year': 2022,
      'loan.amount': 60000,
      'guarantor.owns_home': true,
      'guarantor.years_at_residence': 6,
      'guarantor.industry_experience_years': 6,
    };
    const citizens = evaluatePolicy({
      lenderId: 'citizens-bank',
      policyVersionId: 'v-citizens',
      policy: loaded['citizens-bank'].policy,
      answers: class8NoMileage,
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(citizens.status).toBe('needs_info');
    expect(citizens.missingFields).toContain('equipment.mileage');
    expect(citizens.missingFields).not.toContain('loan.term_months');
  });

  it('lets single-program lenders exceed 85 fit score on strong deals', () => {
    const strongSmallDeal: FeatureMap = {
      ...riveraExcavation,
      'business.start_date': '2012-01-01',
      'guarantor.fico': 800,
      'credit.paynet': 780,
      'credit.largest_comparable_credit': 150000,
      'loan.amount': 25000,
      'loan.term_months': 24,
      'equipment.year': 2026,
      'guarantor.industry_experience_years': 12,
    };
    const adv = evaluatePolicy({
      lenderId: 'advantage-financing',
      policyVersionId: 'v-adv',
      policy: loaded['advantage-financing'].policy,
      answers: strongSmallDeal,
      asOf: AS_OF,
      taxonomy,
      catalog,
    });
    expect(adv.status).toBe('eligible');
    expect(adv.fitScore).toBeGreaterThan(85);
  });
});
