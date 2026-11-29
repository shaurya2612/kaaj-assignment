import { describe, expect, it } from 'vitest';
import { saveDraft, useApi } from '../../../test/helpers';

describe('programRoutes', () => {
  const api = useApi();
  const version = async (id: string) => (await api.app.inject({ url: `/versions/${id}` })).json();

  it('adds a program, refusing a key the version already has', async () => {
    const id = await saveDraft(api.db);
    const added = await api.app.inject({ method: 'POST', url: `/versions/${id}/programs`, payload: { key: 'bronze', name: 'Bronze', rank: 3 } });
    expect(added.statusCode).toBe(201);
    expect((await version(id)).programs.map((p: { key: string }) => p.key)).toEqual(['gold', 'silver', 'bronze']);
    const dup = await api.app.inject({ method: 'POST', url: `/versions/${id}/programs`, payload: { key: 'gold', name: 'Gold 2', rank: 1 } });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error.code).toBe('duplicate');
  });

  it('changes a program; its rules follow a new key', async () => {
    const id = await saveDraft(api.db);
    const gold = (await version(id)).programs[0];
    const res = await api.app.inject({ method: 'PATCH', url: `/programs/${gold.id}`, payload: { key: 'tier_1', rateNote: 'From 7.5%' } });
    expect(res.json()).toMatchObject({ key: 'tier_1', name: 'Gold', rateNote: 'From 7.5%' });
    expect((await version(id)).rules[0].program).toBe('tier_1');
    const bad = await api.app.inject({ method: 'PATCH', url: `/programs/${gold.id}`, payload: { key: 'Tier One' } });
    expect(bad.json().error.fields[0].path).toBe('body.key');
  });

  it('only deletes a program with no rules left', async () => {
    const id = await saveDraft(api.db);
    const [gold] = (await version(id)).programs;
    const inUse = await api.app.inject({ method: 'DELETE', url: `/programs/${gold.id}` });
    expect(inUse.statusCode).toBe(409);
    expect(inUse.json().error.code).toBe('program_in_use');
    const empty = (await api.app.inject({ method: 'POST', url: `/versions/${id}/programs`, payload: { key: 'bronze', name: 'Bronze', rank: 3 } })).json();
    expect((await api.app.inject({ method: 'DELETE', url: `/programs/${empty.id}` })).statusCode).toBe(204);
  });
});
