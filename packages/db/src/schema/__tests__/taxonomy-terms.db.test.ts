import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { CHECK, pgErrorCode, UNIQUE, useTestDb } from '../../../test/helpers';
import { equipmentTypes, industries } from '../taxonomy';
import { taxonomyTerms } from '../taxonomy-terms';

describe('taxonomyTerms', () => {
  const db = useTestDb();
  beforeEach(async () => {
    await db.insert(industries).values([{ code: 'otr_trucking', label: 'Long-haul trucking' }, { code: 'restaurants', label: 'Restaurants' }]);
    await db.insert(equipmentTypes).values({ code: 'restaurant_equipment', label: 'Restaurant equipment' });
  });
  const term = (kind: 'industry' | 'equipment', text: string, code: string) => ({
    kind,
    term: text,
    termNormalized: text.toLowerCase(),
    source: 'lender_pdf' as const,
    ...(kind === 'industry' ? { industryCode: code } : { equipmentCode: code }),
  });

  it('lets a wording belong to only one code per taxonomy (D-037)', async () => {
    await db.insert(taxonomyTerms).values(term('industry', 'OTR', 'otr_trucking'));
    expect(await pgErrorCode(db.insert(taxonomyTerms).values(term('industry', 'OTR', 'restaurants')))).toBe(UNIQUE);
  });

  it('allows the same wording once in each taxonomy', async () => {
    await db.insert(taxonomyTerms).values([term('industry', 'Restaurant', 'restaurants'), term('equipment', 'Restaurant', 'restaurant_equipment')]);
    expect(await db.$count(taxonomyTerms)).toBe(2);
  });

  it('requires the code column that matches the kind, and only that one', async () => {
    const wrongColumn = { ...term('industry', 'OTR', 'otr_trucking'), industryCode: null, equipmentCode: 'restaurant_equipment' };
    expect(await pgErrorCode(db.insert(taxonomyTerms).values(wrongColumn))).toBe(CHECK);
  });

  it('is removed with its code', async () => {
    await db.insert(taxonomyTerms).values(term('industry', 'OTR', 'otr_trucking'));
    await db.delete(industries).where(eq(industries.code, 'otr_trucking'));
    expect(await db.$count(taxonomyTerms)).toBe(0);
  });
});
