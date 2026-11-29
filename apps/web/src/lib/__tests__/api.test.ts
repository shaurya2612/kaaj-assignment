import { describe, expect, it } from 'vitest';
import { stubApi } from '../../../test/render';
import { api, ApiError } from '../api';

describe('api', () => {
  it('calls the API under /api and returns its JSON', async () => {
    const calls = stubApi({ 'GET /documents': [{ id: 'd1' }] });
    expect(await api.recentDocuments()).toEqual([{ id: 'd1' }]);
    expect(calls[0]!.url).toBe('/api/documents');
  });

  it('throws an ApiError with the error body', async () => {
    stubApi({ 'GET /documents/x': new Response(JSON.stringify({ error: { code: 'not_found', message: 'gone' } }), { status: 404 }) });
    await expect(api.document('x')).rejects.toMatchObject({ status: 404, body: { code: 'not_found' } });
    await expect(api.document('x')).rejects.toBeInstanceOf(ApiError);
  });

  it('sends the lender as lenderId or lenderName before the file', async () => {
    const calls = stubApi({ 'POST /documents': { documentId: 'd' } });
    const file = new File(['%PDF-'], 'g.pdf', { type: 'application/pdf' });
    await api.upload(file, { kind: 'new', name: 'Acme' });
    await api.upload(file, { kind: 'existing', id: 'l1', name: 'Acme' });
    const forms = calls.map((c) => [...(c.init!.body as FormData).keys()]);
    expect(forms).toEqual([['lenderName', 'file'], ['lenderId', 'file']]);
  });
});
