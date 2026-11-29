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

  it('sends review changes as JSON', async () => {
    const calls = stubApi({ 'PATCH /rules/r1': { id: 'r1' }, 'POST /unmapped/c1/resolve': {}, 'POST /versions/v1/publish': {} });
    await api.updateRule('r1', { value: 700 });
    await api.resolveClause('c1', { resolution: 'dismissed', note: 'n' });
    await api.publish('v1');
    expect(calls.map((c) => [c.init!.method, c.init!.body])).toEqual([
      ['PATCH', '{"value":700}'],
      ['POST', '{"resolution":"dismissed","note":"n"}'],
      ['POST', undefined],
    ]);
    expect((calls[0]!.init!.headers as Record<string, string>)['content-type']).toBe('application/json');
  });

  it('sends a new question to be checked, with whether to add a repeat anyway', async () => {
    const calls = stubApi({ 'POST /unmapped/c1/new-field': { field: null } });
    await api.addQuestion('c1', { key: 'loan.x' }, true);
    expect(calls[0]!.init!.body).toBe('{"field":{"key":"loan.x"},"useAnyway":true}');
  });

  it('copies a version into a new draft, and compares a draft with the published version', async () => {
    stubApi({ 'POST /versions/v1/clone': { policyVersionId: 'v2', versionNo: 2 }, 'GET /versions/v1/diff': { diff: null } });
    expect(await api.cloneVersion('v1')).toEqual({ policyVersionId: 'v2', versionNo: 2 });
    expect(await api.diff('v1')).toEqual({ diff: null });
  });

  it('asks for a draft’s own provisional questions with the active ones (D-056)', async () => {
    const calls = stubApi({ 'GET /field-definitions?versionId=v1': [], 'GET /field-definitions': [] });
    await api.fields('v1');
    await api.fields();
    expect(calls.map((c) => c.url)).toEqual(['/api/field-definitions?versionId=v1', '/api/field-definitions']);
  });

  it('links the stored PDF at a page', () => {
    expect(api.documentFileUrl('d1', 3)).toBe('/api/documents/d1/file#page=3&navpanes=0&view=FitH');
  });
});
