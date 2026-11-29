import { beforeEach, describe, expect, it } from 'vitest';
import { draftWithProvisionalField, useTestDb } from '../../../test/helpers';
import { loadStartingData, seedStartingData } from '../../seed';
import { loadCatalogContext } from '../catalog-context';

describe('loadCatalogContext', () => {
  const db = useTestDb();
  beforeEach(async () => {
    await seedStartingData(db, loadStartingData());
  });

  it('gives field labels, input types and units for rendering', async () => {
    const { vocabulary } = await loadCatalogContext(db);
    expect(vocabulary.field('credit.comparable_credit_ratio')).toEqual({ label: 'Comparable credit ratio', inputType: 'number', unit: 'ratio' });
    expect(vocabulary.field('nope.missing')).toBeUndefined();
  });

  it('includes a draft’s provisional questions only for that draft (D-056)', async () => {
    const { policyVersionId, key } = await draftWithProvisionalField(db);
    expect((await loadCatalogContext(db)).vocabulary.field(key)).toBeUndefined();
    expect((await loadCatalogContext(db, policyVersionId)).vocabulary.field(key)).toMatchObject({ label: 'Owns home' });
  });

  it('labels codes using the taxonomy the field draws from', async () => {
    const { vocabulary } = await loadCatalogContext(db);
    expect(vocabulary.codeLabel('business.industry', 'otr_trucking')).toBe('Long-haul (OTR) trucking');
    expect(vocabulary.codeLabel('equipment.type', 'otr_trucking')).toBeUndefined();
  });

  it("knows each field's valid options, and that free-value fields have none", async () => {
    const { optionsOf } = await loadCatalogContext(db);
    expect(optionsOf('business.state')?.has('CA')).toBe(true);
    expect(optionsOf('business.state')?.has('PR')).toBe(false);
    expect(optionsOf('equipment.type')?.has('forklift')).toBe(true);
    expect(optionsOf('loan.amount')).toBeNull();
  });

  it("knows each field's valid range, and null for fields without one", async () => {
    const { validationOf } = await loadCatalogContext(db);
    expect(validationOf('guarantor.fico')).toMatchObject({ min: 300, max: 850, integer: true });
    expect(validationOf('business.state')).toBeNull();
    expect(validationOf('no.such_field')).toBeNull();
  });

  it('lists the core fields for the checklist and what each derived field comes from', async () => {
    const { checklist } = await loadCatalogContext(db);
    expect(checklist.coreFields).toContain('guarantor.fico');
    expect(checklist.coreFields).not.toContain('business.years_in_business');
    expect(checklist.derivedFrom['business.years_in_business']).toEqual(['business.start_date']);
  });
});
