import { describe, expect, it } from 'vitest';
import { saveDraft, useApi } from '../../../test/helpers';

describe('lenderRoutes', () => {
  const api = useApi();

  it('creates a lender with a slug made from its name, and refuses the same slug twice', async () => {
    const res = await api.app.inject({ method: 'POST', url: '/lenders', payload: { name: 'Stearns Bank & Co.' } });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ slug: 'stearns-bank-and-co', name: 'Stearns Bank & Co.' });
    const again = await api.app.inject({ method: 'POST', url: '/lenders', payload: { name: 'Other', slug: 'stearns-bank-and-co' } });
    expect(again.statusCode).toBe(409);
    expect((await api.app.inject({ method: 'POST', url: '/lenders', payload: { name: '' } })).statusCode).toBe(422);
  });

  it('lists lenders with their versions and published version', async () => {
    const id = await saveDraft(api.db);
    const [lender] = (await api.app.inject({ url: '/lenders' })).json();
    expect(lender).toMatchObject({ slug: 'acme', publishedVersion: null, versions: [{ id, versionNo: 1, status: 'draft' }] });
    const versions = (await api.app.inject({ url: `/lenders/${lender.id}/versions` })).json();
    expect(versions.map((v: { id: string }) => v.id)).toEqual([id]);
    expect((await api.app.inject({ url: '/lenders/00000000-0000-4000-8000-000000000000/versions' })).statusCode).toBe(404);
  });
});
