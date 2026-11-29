/** Maps flat field answers onto typed domain models (BusinessProfile, Guarantor, BusinessCredit, LoanRequest). */
import { BusinessCredit, BusinessProfile, Guarantor, LoanRequest } from './models';

const CORE_BRIEF_KEYS = new Set([
  'business.industry',
  'business.state',
  'business.start_date',
  'business.annual_revenue',
  'guarantor.fico',
  'guarantor.has_bankruptcy',
  'guarantor.bankruptcy_discharge_date',
  'guarantor.has_judgments',
  'guarantor.has_foreclosures',
  'guarantor.has_repossessions',
  'guarantor.has_tax_liens',
  'guarantor.has_collections_last_3y',
  'guarantor.is_us_citizen',
  'credit.paynet',
  'credit.largest_comparable_credit',
  'credit.recent_contract_count',
  'deal.has_guarantor',
  'loan.amount',
  'loan.term_months',
  'loan.is_sale_leaseback',
  'equipment.type',
  'equipment.year',
  'equipment.is_private_party',
]);

const extraFor = (answers: Readonly<Record<string, unknown>>, prefixes: string[]) => {
  const extra: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(answers)) {
    if (value === undefined || value === null || CORE_BRIEF_KEYS.has(key)) continue;
    if (prefixes.some((p) => key.startsWith(`${p}.`))) extra[key] = value;
  }
  return extra;
};

/** Maps flat answers onto the typed BusinessProfile, Guarantor, BusinessCredit, and LoanRequest models. */
export function toBriefModels(answers: Readonly<Record<string, unknown>>) {
  return {
    business: BusinessProfile.parse({
      industry: answers['business.industry'] ?? null,
      state: answers['business.state'] ?? null,
      startDate: answers['business.start_date'] ?? null,
      annualRevenue: answers['business.annual_revenue'] ?? null,
      extra: extraFor(answers, ['business']),
    }),
    guarantor: Guarantor.parse({
      fico: answers['guarantor.fico'] ?? null,
      hasBankruptcy: answers['guarantor.has_bankruptcy'] ?? null,
      bankruptcyDischargeDate: answers['guarantor.bankruptcy_discharge_date'] ?? null,
      hasJudgments: answers['guarantor.has_judgments'] ?? null,
      hasForeclosures: answers['guarantor.has_foreclosures'] ?? null,
      hasRepossessions: answers['guarantor.has_repossessions'] ?? null,
      hasTaxLiens: answers['guarantor.has_tax_liens'] ?? null,
      hasCollectionsLast3y: answers['guarantor.has_collections_last_3y'] ?? null,
      isUsCitizen: answers['guarantor.is_us_citizen'] ?? null,
      extra: extraFor(answers, ['guarantor']),
    }),
    credit: BusinessCredit.parse({
      paynet: answers['credit.paynet'] ?? null,
      largestComparableCredit: answers['credit.largest_comparable_credit'] ?? null,
      recentContractCount: answers['credit.recent_contract_count'] ?? null,
      extra: extraFor(answers, ['credit']),
    }),
    loan: LoanRequest.parse({
      hasGuarantor: answers['deal.has_guarantor'] ?? null,
      amount: answers['loan.amount'] ?? null,
      termMonths: answers['loan.term_months'] ?? null,
      isSaleLeaseback: answers['loan.is_sale_leaseback'] ?? null,
      equipmentType: answers['equipment.type'] ?? null,
      equipmentYear: answers['equipment.year'] ?? null,
      isPrivateParty: answers['equipment.is_private_party'] ?? null,
      extra: extraFor(answers, ['deal', 'loan', 'equipment']),
    }),
  };
}
