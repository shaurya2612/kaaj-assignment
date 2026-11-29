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
    const res = await api.app.inject({ method: 'POST', url: `/versions/${id}/rules`, payload: { program: 'platinum', operator: 'min', field: 'guarantor.fico', value: 760, severity: 'hard' } });
    expect(res.statusCode).toBe(422);
    expect(res.json().error).toMatchObject({ code: 'invalid', message: 'program "platinum" isn\'t in this version' });
  });

  it('404s for an unknown rule', async () => {
    expect((await api.app.inject({ method: 'PATCH', url: '/rules/00000000-0000-4000-8000-000000000000', payload: {} })).statusCode).toBe(404);
  });
});
