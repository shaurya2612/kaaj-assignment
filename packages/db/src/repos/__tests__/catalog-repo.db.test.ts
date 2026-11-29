import { FieldDefinition } from '@lender-match/core';
import { describe, expect, it } from 'vitest';
import { useTestDb } from '../../../test/helpers';
import { createCatalogRepo } from '../catalog-repo';

const field = (key: string, label: string) => FieldDefinition.parse({ key, label, question: `${label}?`, inputType: 'boolean', tier: 'extended', scope: 'profile' });

describe('createCatalogRepo', () => {
  const db = useTestDb();
  const repo = createCatalogRepo(db);

  it('adds a field, and refuses the same key or the same label in other words', async () => {
    expect(await repo.createField(field('guarantor.is_homeowner', 'Owns home'))).toMatchObject({ key: 'guarantor.is_homeowner', inputType: 'boolean' });
    expect((await repo.listFields()).map((f) => f.key)).toContain('guarantor.is_homeowner');
    await expect(repo.createField(field('guarantor.is_homeowner', 'Other'))).rejects.toMatchObject({ code: 'duplicate' });
    await expect(repo.createField(field('guarantor.homeowner', '  OWNS home. '))).rejects.toMatchObject({ code: 'duplicate' });
  });

  it('lists both taxonomies, empty in a fresh database', async () => {
    expect(await repo.taxonomy()).toEqual({ industries: [], equipmentTypes: [] });
  });

  it('filters form fields by scope and tier, excluding derived and provisional fields (D-056)', async () => {
    await repo.createField(field('guarantor.is_homeowner', 'Owns home'));
    const coreProfile = await repo.listFormFields({ scope: 'profile', tier: 'core' });
    expect(coreProfile.map((f) => f.key)).toEqual(['guarantor.fico']);
    const dealFields = await repo.listFormFields({ scope: 'deal' });
    expect(dealFields.map((f) => f.key)).toEqual(['loan.amount']);
  });
});
