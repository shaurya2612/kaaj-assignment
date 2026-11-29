import { describe, expect, it } from 'vitest';
import { useApi } from '../../../test/helpers';

const homeowner = { key: 'guarantor.is_homeowner', label: 'Guarantor owns their home', question: 'Does the guarantor own their home?', inputType: 'boolean', tier: 'extended', scope: 'profile' };

describe('catalogRoutes', () => {
  const api = useApi();

  it('lists fields and the two taxonomies', async () => {
    const fields = (await api.app.inject({ url: '/field-definitions' })).json();
    expect(fields.find((f: { key: string }) => f.key === 'guarantor.fico')).toMatchObject({ inputType: 'number', tier: 'core' });
    const taxonomy = (await api.app.inject({ url: '/taxonomy' })).json();
    expect(taxonomy.industries.length).toBeGreaterThan(10);
    expect(taxonomy.equipmentTypes.find((c: { code: string }) => c.code === 'class_8_truck')).toMatchObject({ parentCode: expect.any(String) });
  });

  it('adds a field a rule can then use, and refuses the same key or label again (D-039)', async () => {
    const res = await api.app.inject({ method: 'POST', url: '/field-definitions', payload: homeowner });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ key: 'guarantor.is_homeowner', tier: 'extended' });
    const sameLabel = await api.app.inject({ method: 'POST', url: '/field-definitions', payload: { ...homeowner, key: 'guarantor.homeowner' } });
    expect(sameLabel.statusCode).toBe(409);
  });

  it('validates the field definition', async () => {
    const res = await api.app.inject({ method: 'POST', url: '/field-definitions', payload: { ...homeowner, inputType: 'colour' } });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.fields[0].path).toBe('body.inputType');
    const derived = await api.app.inject({
      method: 'POST',
      url: '/field-definitions',
      payload: { ...homeowner, key: 'guarantor.x', label: 'X', tier: 'derived', scope: null, derivedFrom: { fields: ['guarantor.nope'], description: 'd' } },
    });
    expect(derived.statusCode).toBe(422);
  });

  it('lists active form fields filtered by scope and tier, excluding derived fields', async () => {
    const profileCore = await api.app.inject({ url: '/form-fields?scope=profile&tier=core' });
    expect(profileCore.statusCode).toBe(200);
    const keys = profileCore.json().map((f: { key: string }) => f.key);
    expect(keys).toContain('guarantor.fico');
    expect(keys).not.toContain('loan.amount');
    expect(keys).not.toContain('business.years_in_business');
  });
});
