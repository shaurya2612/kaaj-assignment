/** Derives computed application features once per run as of `asOf` (D-024, D-027, D-032). */
import { ancestorsAndSelf } from '../../fields/taxonomy';
import type { FeatureMap, TaxonomyCatalog } from '../types';
import { parseIsoDate, wholeYearsBetween } from './dates';

/**
 * Computes all derived fields from raw applicant answers as of `asOf`:
 * years in business, startup flag, industry group, years since bankruptcy (only when
 * discharged), equipment age, comparable credit ratio, and CDL / titled flags.
 */
export function deriveFeatures(
  answers: FeatureMap,
  asOf: string | Date,
  taxonomy: TaxonomyCatalog,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...answers };
  delete out['guarantor.years_since_bankruptcy'];

  const tib = wholeYearsBetween(answers['business.start_date'], asOf);
  if (tib !== null) {
    out['business.years_in_business'] = tib;
    out['business.is_startup'] = tib < 2;
  }

  const industry = answers['business.industry'];
  if (typeof industry === 'string' && industry.length > 0) {
    const chain = ancestorsAndSelf(industry, taxonomy.industries);
    out['business.industry_group'] = chain[chain.length - 1]!;
  }

  if (answers['guarantor.has_bankruptcy'] === true) {
    const yearsSinceBk = wholeYearsBetween(answers['guarantor.bankruptcy_discharge_date'], asOf);
    if (yearsSinceBk !== null) out['guarantor.years_since_bankruptcy'] = yearsSinceBk;
  }

  const asOfDate = parseIsoDate(asOf);
  const modelYear = answers['equipment.year'];
  if (asOfDate && typeof modelYear === 'number' && Number.isFinite(modelYear)) {
    out['equipment.age_years'] = Math.max(0, asOfDate.year - modelYear);
  }

  const largest = answers['credit.largest_comparable_credit'];
  const amount = answers['loan.amount'];
  if (typeof largest === 'number' && typeof amount === 'number' && Number.isFinite(largest) && amount > 0) {
    out['credit.comparable_credit_ratio'] = largest / amount;
  }

  const eqCode = answers['equipment.type'];
  if (typeof eqCode === 'string') {
    const eq = taxonomy.equipmentTypes.find((e) => e.code === eqCode);
    if (eq) {
      out['equipment.requires_cdl'] = eq.requiresCdl;
      out['equipment.is_titled'] = eq.isTitled;
    }
  }

  return out;
}
