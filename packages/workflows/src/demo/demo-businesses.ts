/**
 * Three made-up businesses for the demo (D-091): one eligible at several lenders, one that needs
 * more information because it has no PayNet score, and one that no lender takes (FICO 600).
 * Each answers the extended questions lenders check most, so the demo isn't all "Needs more information".
 */

export type DemoBusiness = {
  name: string;
  /** Business profile answers, asked once and reused by every loan request. */
  profile: Record<string, unknown>;
  /** The loan request's answers. */
  deal: Record<string, unknown>;
};

const cleanRecord = {
  'guarantor.has_bankruptcy': false,
  'guarantor.has_judgments': false,
  'guarantor.has_foreclosures': false,
  'guarantor.has_repossessions': false,
  'guarantor.has_tax_liens': false,
  'guarantor.has_collections_last_3y': false,
  'guarantor.is_us_citizen': true,
};

/** Extended answers lenders check most (owning a home, years at the address, industry experience). */
const establishedOwner = {
  'guarantor.owns_home': true,
  'guarantor.years_at_residence': 9,
  'guarantor.industry_experience_years': 15,
};

export const DEMO_BUSINESSES: readonly DemoBusiness[] = [
  {
    name: 'Rivera Excavation',
    profile: {
      'business.industry': 'construction',
      'business.state': 'TX',
      'business.start_date': '2018-04-01',
      'business.annual_revenue': 2400000,
      'guarantor.fico': 745,
      ...cleanRecord,
      ...establishedOwner,
      'credit.paynet': 700,
      'credit.largest_comparable_credit': 150000,
      'credit.recent_contract_count': 3,
    },
    deal: {
      'deal.has_guarantor': true,
      'loan.amount': 120000,
      'loan.term_months': 48,
      'loan.is_sale_leaseback': false,
      'equipment.type': 'construction_equipment_heavy',
      'equipment.year': 2023,
      'equipment.is_private_party': false,
    },
  },
  {
    name: 'Cedar Landscaping',
    profile: {
      'business.industry': 'landscaping',
      'business.state': 'OH',
      'business.start_date': '2020-06-15',
      'business.annual_revenue': 850000,
      'guarantor.fico': 712,
      ...cleanRecord,
      ...establishedOwner,
      'credit.largest_comparable_credit': 60000,
      'credit.recent_contract_count': 1,
    },
    deal: {
      'deal.has_guarantor': true,
      'loan.amount': 55000,
      'loan.term_months': 48,
      'loan.is_sale_leaseback': false,
      'equipment.type': 'lawn_turf_equipment',
      'equipment.year': 2024,
      'equipment.is_private_party': false,
    },
  },
  {
    name: 'Harbor Auto Repair',
    profile: {
      'business.industry': 'automotive_repair',
      'business.state': 'FL',
      'business.start_date': '2021-02-01',
      'business.annual_revenue': 420000,
      'guarantor.fico': 600,
      ...cleanRecord,
      'guarantor.owns_home': false,
      'guarantor.years_at_residence': 2,
      'guarantor.industry_experience_years': 6,
      'credit.paynet': 640,
      'credit.largest_comparable_credit': 15000,
      'credit.recent_contract_count': 0,
    },
    deal: {
      'deal.has_guarantor': true,
      'loan.amount': 40000,
      'loan.term_months': 36,
      'loan.is_sale_leaseback': false,
      'equipment.type': 'automotive_repair_equipment',
      'equipment.year': 2022,
      'equipment.is_private_party': false,
    },
  },
];
