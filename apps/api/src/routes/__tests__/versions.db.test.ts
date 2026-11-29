import { describe, expect, it } from 'vitest';
import { draftPolicy, saveDraft, useApi } from '../../../test/helpers';

describe('versionRoutes', () => {
  const api = useApi();
  const get = async (url: string) => (await api.app.inject({ url })).json();
  const post = (url: string, payload?: object) => api.app.inject({ method: 'POST', url, ...(payload ? { payload } : {}) });

  it('returns the full draft with ids, programs by key, flags, clauses and checklist', async () => {
    const id = await saveDraft(api.db);
    const v = await get(`/versions/${id}`);
    expect(v).toMatchObject({ id, status: 'draft', versionNo: 1, lender: { slug: 'acme', name: 'Acme Capital' } });
    expect(v.programs.map((p: { key: string }) => p.key)).toEqual(['gold', 'silver']);
    expect(v.rules[0]).toMatchObject({ id: expect.any(String), program: 'gold', operator: 'min', value: 720, flags: [] });
    expect(v.unmapped[0]).toMatchObject({ category: 'unmapped', term: 'homeownership', resolution: null });
  });

  it('blocks publishing while an unmapped requirement is open, then publishes once it is resolved (D-038)', async () => {
    const id = await saveDraft(api.db);
    const blocked = await post(`/versions/${id}/publish`);
    expect(blocked.statusCode).toBe(409);
    expect(blocked.json().error.code).toBe('publish_blocked');

    const clause = (await get(`/versions/${id}`)).unmapped[0];
    await post(`/unmapped/${clause.id}/resolve`, { resolution: 'dismissed', note: 'not a credit criterion for us' });
    const published = await post(`/versions/${id}/publish`);
    expect(published.json()).toEqual({ id, status: 'published', archivedVersionId: null });
    expect((await get(`/versions/${id}`)).fieldImpact).toBeTruthy();
  });

  it('answers 409 to any change once a version is published, and clones it into a new draft (D-010)', async () => {
    const id = await saveDraft(api.db, { ...draftPolicy(), unmapped: [] });
    await post(`/versions/${id}/publish`);
    const rule = (await get(`/versions/${id}`)).rules[0];
    const edit = await api.app.inject({ method: 'PATCH', url: `/rules/${rule.id}`, payload: { value: 700 } });
    expect(edit.statusCode).toBe(409);
    expect(edit.json().error.code).toBe('not_draft');

    const clone = await post(`/versions/${id}/clone`);
    expect(clone.statusCode).toBe(201);
    expect(clone.json().versionNo).toBe(2);
    const copy = await get(`/versions/${clone.json().policyVersionId}`);
    expect(copy).toMatchObject({ status: 'draft', changeNote: 'Copied from version 1' });
    expect(copy.rules).toHaveLength(3);
  });

  it('compares a draft with the published version, and archives the old one when the new one is published (D-048)', async () => {
    const id = await saveDraft(api.db, { ...draftPolicy(), unmapped: [] });
    expect((await get(`/versions/${id}/diff`)).diff).toBeNull();
    await post(`/versions/${id}/publish`);
    const draftId = (await post(`/versions/${id}/clone`)).json().policyVersionId;
    const gold = (await get(`/versions/${draftId}`)).rules[0];
    await api.app.inject({ method: 'PATCH', url: `/rules/${gold.id}`, payload: { value: 740 } });

    const { publishedVersionId, diff } = await get(`/versions/${draftId}/diff`);
    expect(publishedVersionId).toBe(id);
    expect(diff.rules.changed.map((c: { before: { value: number }; after: { value: number }; changed: string[] }) => [c.before.value, c.after.value, c.changed])).toEqual([
      [720, 740, ['value']],
    ]);
    expect(diff.rules.unchanged).toBe(2);

    expect((await post(`/versions/${draftId}/publish`)).json().archivedVersionId).toBe(id);
    expect((await get(`/versions/${id}`)).status).toBe('archived');
    expect(api.recheckStarted.at(-1)).toMatchObject({ versionId: draftId, previousVersionId: id });
  });

  it('deletes rejected rules when publishing, so only rules in effect are published', async () => {
    const id = await saveDraft(api.db, { ...draftPolicy(), unmapped: [] });
    const silver = (await get(`/versions/${id}`)).rules[1];
    await api.app.inject({ method: 'PATCH', url: `/rules/${silver.id}`, payload: { reviewStatus: 'rejected' } });
    await post(`/versions/${id}/publish`);
    expect((await get(`/versions/${id}`)).rules.map((r: { value: number }) => r.value)).toEqual([720, 250000]);
  });

  it('404s for an unknown version and 422s for a malformed id', async () => {
    expect((await api.app.inject({ url: '/versions/00000000-0000-4000-8000-000000000000' })).statusCode).toBe(404);
    expect((await api.app.inject({ url: '/versions/nope' })).statusCode).toBe(422);
  });
});
