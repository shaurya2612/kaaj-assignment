import { describe, expect, it } from 'vitest';
import { saveDraft, useApi } from '../../../test/helpers';

describe('unmappedRoutes', () => {
  const api = useApi();
  const setup = async () => {
    const id = await saveDraft(api.db);
    const clause = (await api.app.inject({ url: `/versions/${id}` })).json().unmapped[0];
    return { id, clause };
  };
  const resolve = (clauseId: string, payload: object) => api.app.inject({ method: 'POST', url: `/unmapped/${clauseId}/resolve`, payload });
  const version = async (id: string) => (await api.app.inject({ url: `/versions/${id}` })).json();

  it('dismisses a clause only with a reason (D-038)', async () => {
    const { id, clause } = await setup();
    const noReason = await resolve(clause.id, { resolution: 'dismissed', note: '  ' });
    expect(noReason.statusCode).toBe(422);
    expect((await resolve(clause.id, { resolution: 'dismissed', note: 'marketing text' })).json()).toEqual({ id: clause.id, resolution: 'dismissed', resolvedRuleId: null });
    expect((await version(id)).unmapped[0]).toMatchObject({ resolution: 'dismissed', resolutionNote: 'marketing text' });
  });

  it('turns a clause into an approved underwriter-review rule quoting the same text', async () => {
    const { id, clause } = await setup();
    const { resolvedRuleId } = (await resolve(clause.id, { resolution: 'manual_check', note: 'Confirm the guarantor owns their home' })).json();
    const rule = (await version(id)).rules.find((r: { id: string }) => r.id === resolvedRuleId);
    expect(rule).toMatchObject({ operator: 'manual', severity: 'manual_check', message: 'Confirm the guarantor owns their home', reviewStatus: 'approved', source: { page: 1, quote: 'Homeowners only.' } });
  });

  it('replaces a clause with a reviewer-written rule on an existing field, checked like any edit', async () => {
    const { id, clause } = await setup();
    const rule = { program: null, operator: 'is_false', field: 'guarantor.has_foreclosures', severity: 'hard' };
    const res = await resolve(clause.id, { resolution: 'new_field', rule });
    expect(res.statusCode).toBe(200);
    const saved = (await version(id)).rules.find((r: { id: string }) => r.id === res.json().resolvedRuleId);
    expect(saved).toMatchObject({ field: 'guarantor.has_foreclosures', reviewStatus: 'edited', source: { page: 1, quote: 'Homeowners only.' } });
  });

  it('reports a bad rule under body.rule, and refuses to resolve a clause twice', async () => {
    const { clause } = await setup();
    const bad = await resolve(clause.id, { resolution: 'new_field', rule: { operator: 'min', field: 'guarantor.fico', severity: 'hard' } });
    expect(bad.statusCode).toBe(422);
    expect(bad.json().error.fields[0].path).toMatch(/^body\.rule/);
    await resolve(clause.id, { resolution: 'manual_check' });
    const again = await resolve(clause.id, { resolution: 'manual_check' });
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('already_resolved');
  });

  it('validates the resolution kind', async () => {
    const { clause } = await setup();
    expect((await resolve(clause.id, { resolution: 'ignore' })).statusCode).toBe(422);
  });

  it('undoes a decision, removing the rule it added, and 409s when there is none (D-054)', async () => {
    const { id, clause } = await setup();
    const { resolvedRuleId } = (await resolve(clause.id, { resolution: 'manual_check' })).json();
    const reopen = () => api.app.inject({ method: 'POST', url: `/unmapped/${clause.id}/reopen` });
    expect((await reopen()).json()).toEqual({ id: clause.id, resolution: null });
    const after = await version(id);
    expect(after.unmapped[0]).toMatchObject({ resolution: null, resolvedRuleId: null });
    expect(after.rules.some((r: { id: string }) => r.id === resolvedRuleId)).toBe(false);
    const again = await reopen();
    expect(again.statusCode).toBe(409);
    expect(again.json().error.code).toBe('not_resolved');
  });
});
