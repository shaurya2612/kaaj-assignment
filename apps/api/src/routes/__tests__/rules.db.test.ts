import { describe, expect, it } from 'vitest';
import { saveDraft, useApi } from '../../../test/helpers';

describe('ruleRoutes', () => {
  const api = useApi();
  const version = async (id: string) => (await api.app.inject({ url: `/versions/${id}` })).json();

  it('changes a rule, marks it edited and re-runs the checks on it (D-050)', async () => {
    const id = await saveDraft(api.db);
    const gold = (await version(id)).rules[0];
    const res = await api.app.inject({ method: 'PATCH', url: `/rules/${gold.id}`, payload: { value: 700 } });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ value: 700, reviewStatus: 'edited', flags: [{ code: 'number_not_in_quote' }] });
    expect((await version(id)).rules[0]).toMatchObject({ value: 700, reviewStatus: 'edited' });
  });

  it('keeps the rule as read on the first change, and clears it when changed back (D-054)', async () => {
    const id = await saveDraft(api.db);
    const gold = (await version(id)).rules[0];
    expect(gold.original).toBeNull();
    const patch = (payload: object) => api.app.inject({ method: 'PATCH', url: `/rules/${gold.id}`, payload });
    await patch({ value: 700 });
    await patch({ value: 710 });
    expect((await version(id)).rules[0]).toMatchObject({ value: 710, original: { value: gold.value } });
    await patch({ reviewStatus: 'approved' });
    expect((await version(id)).rules[0].original).toMatchObject({ value: gold.value });
    const back = await patch({ value: gold.value, reviewStatus: 'pending' });
    expect(back.json()).toMatchObject({ value: gold.value, reviewStatus: 'pending', original: null });
    expect((await version(id)).rules[0].original).toBeNull();
  });

  it('approves or rejects a rule as it is when only reviewStatus is sent', async () => {
    const id = await saveDraft(api.db);
    const gold = (await version(id)).rules[0];
    const res = await api.app.inject({ method: 'PATCH', url: `/rules/${gold.id}`, payload: { reviewStatus: 'approved' } });
    expect(res.json()).toMatchObject({ value: 720, reviewStatus: 'approved', flags: [] });
  });

  it('rejects an invalid rule or an unknown field with the fields that are wrong', async () => {
    const id = await saveDraft(api.db);
    const gold = (await version(id)).rules[0];
    const bad = await api.app.inject({ method: 'PATCH', url: `/rules/${gold.id}`, payload: { value: 'high' } });
    expect(bad.statusCode).toBe(422);
    expect(bad.json().error.fields[0].path).toBe('body.value');
    const unknown = await api.app.inject({ method: 'PATCH', url: `/rules/${gold.id}`, payload: { field: 'guarantor.vibes' } });
    expect(unknown.json().error.fields).toEqual([{ path: 'body.field', message: '"guarantor.vibes" isn\'t a field in the catalog; add it first' }]);
  });

  it('adds a rule after the others, checked against them, and deletes it', async () => {
    const id = await saveDraft(api.db);
    const payload = { program: null, operator: 'min', field: 'loan.amount', value: 300000, severity: 'hard', source: { page: 1, quote: 'Maximum amount $250,000' } };
    const added = await api.app.inject({ method: 'POST', url: `/versions/${id}/rules`, payload });
    expect(added.statusCode).toBe(201);
    expect(added.json().flags.map((f: { code: string }) => f.code)).toEqual(['number_not_in_quote', 'min_above_max']);
    expect((await version(id)).rules.at(-1).id).toBe(added.json().id);
    expect((await api.app.inject({ method: 'DELETE', url: `/rules/${added.json().id}` })).statusCode).toBe(204);
    expect((await version(id)).rules).toHaveLength(3);
  });

  it('refuses a rule on a program the version does not have', async () => {
    const id = await saveDraft(api.db);
    const res = await api.app.inject({ method: 'POST', url: `/versions/${id}/rules`, payload: { program: 'platinum', operator: 'min', field: 'guarantor.fico', value: 760, severity: 'hard', reviewerSource: 'Lender email' } });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toMatchObject({ code: 'invalid', message: 'program "platinum" isn\'t in this version' });
  });

  it('adds a rule without a PDF sentence only with a note on where it comes from (D-059)', async () => {
    const id = await saveDraft(api.db);
    const payload = { program: null, operator: 'min', field: 'business.years_in_business', value: 2, severity: 'hard' };
    const missing = await api.app.inject({ method: 'POST', url: `/versions/${id}/rules`, payload });
    expect(missing.statusCode).toBe(422);
    expect(missing.json().error.fields).toEqual([{ path: 'body.reviewerSource', message: 'say where this rule comes from, or give its sentence from the policy' }]);
    const res = await api.app.inject({ method: 'POST', url: `/versions/${id}/rules`, payload: { ...payload, reviewerSource: ' Lender email, 3 Dec ' } });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ reviewStatus: 'edited', reviewerSource: 'Lender email, 3 Dec', source: null });
    expect(res.json().flags.map((f: { code: string }) => f.code)).not.toContain('no_source');
    const added = (await version(id)).rules.at(-1);
    expect(added).toMatchObject({ value: 2, reviewerSource: 'Lender email, 3 Dec' });
    const changed = await api.app.inject({ method: 'PATCH', url: `/rules/${added.id}`, payload: { value: 3 } });
    expect(changed.json().flags.map((f: { code: string }) => f.code)).not.toContain('no_source');
  });

  it('404s for an unknown rule', async () => {
    expect((await api.app.inject({ method: 'PATCH', url: '/rules/00000000-0000-4000-8000-000000000000', payload: {} })).statusCode).toBe(404);
  });
});
