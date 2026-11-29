import { describe, expect, it } from 'vitest';
import { makePdf } from '../../../../../packages/ingestion/test/helpers';
import { multipart, useApi } from '../../../test/helpers';

describe('documentRoutes', () => {
  const api = useApi();

  it('stores the PDF, starts ingestion and answers 202 at once (D-004)', async () => {
    const res = await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'acme.pdf', bytes: await makePdf(['Minimum FICO 700']) }) });
    expect(res.statusCode).toBe(202);
    const body = res.json();
    expect(body).toMatchObject({ hatchetRunId: 'hatchet-1', duplicateDocument: false });
    expect(api.started).toEqual([{ extractionRunId: body.extractionRunId, documentId: body.documentId, failOnce: null }]);

    const status = await api.app.inject({ url: `/documents/${body.documentId}` });
    expect(status.json()).toMatchObject({ filename: 'acme.pdf', runs: [{ id: body.extractionRunId, status: 'queued', hatchetRunId: 'hatchet-1', draftVersionId: null }] });
  });

  it('records the lender given with the upload, and 404s for an unknown one', async () => {
    const lender = (await api.app.inject({ method: 'POST', url: '/lenders', payload: { name: 'Acme Capital' } })).json();
    const pdf = await makePdf(['x']);
    const ok = await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'a.pdf', bytes: pdf }, { lenderId: lender.id }) });
    expect((await api.app.inject({ url: `/documents/${ok.json().documentId}` })).json().lenderId).toBe(lender.id);
    const missing = await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'b.pdf', bytes: await makePdf(['y']) }, { lenderId: '00000000-0000-4000-8000-000000000000' }) });
    expect(missing.statusCode).toBe(404);
  });

  it('files the upload under a lender named by the reviewer, reusing one that exists (D-051)', async () => {
    const first = await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'a.pdf', bytes: await makePdf(['one']) }, { lenderName: 'Harbor Point Leasing' }) });
    const second = await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'b.pdf', bytes: await makePdf(['two']) }, { lenderName: '  harbor point leasing ' }) });
    const lenderOf = async (res: { json(): { documentId: string } }) => (await api.app.inject({ url: `/documents/${res.json().documentId}` })).json().lenderId;
    expect(await lenderOf(first)).toBe(await lenderOf(second));
    const lenders = (await api.app.inject({ url: '/lenders' })).json();
    expect(lenders.map((l: { slug: string; name: string }) => [l.slug, l.name])).toEqual([['harbor-point-leasing', 'Harbor Point Leasing']]);
  });

  it('refuses both a lender id and a name, and the same PDF filed under another lender', async () => {
    const pdf = await makePdf(['same']);
    const both = await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'a.pdf', bytes: pdf }, { lenderId: '00000000-0000-4000-8000-000000000000', lenderName: 'X' }) });
    expect(both.json().error.fields).toEqual([{ path: 'body.lenderName', message: 'send lenderId or lenderName, not both' }]);
    await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'a.pdf', bytes: pdf }, { lenderName: 'Acme' }) });
    const moved = await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'a.pdf', bytes: pdf }, { lenderName: 'Other Bank' }) });
    expect(moved.statusCode).toBe(409);
    expect(moved.json().error.code).toBe('lender_mismatch');
    const names = (await api.app.inject({ url: '/lenders' })).json().map((l: { name: string }) => l.name);
    expect(names).toEqual(['Acme']); // "Other Bank" was made for the refused upload and removed again
  });

  it('rejects a missing file and a file that is not a PDF with the error shape', async () => {
    const none = await api.app.inject({ method: 'POST', url: '/documents', ...multipart(null, { lenderId: '' }) });
    expect(none.statusCode).toBe(422);
    expect(none.json()).toEqual({ error: { code: 'validation_failed', message: 'the request is not valid', fields: [{ path: 'body.file', message: 'a PDF file is required' }] } });
    const text = await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'notes.pdf', bytes: new TextEncoder().encode('hello') }) });
    expect(text.statusCode).toBe(422);
    expect(text.json().error.code).toBe('invalid_pdf');
    expect(api.started).toEqual([]);
  });

  it('lists recent uploads, newest first', async () => {
    const first = (await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'a.pdf', bytes: await makePdf(['a']) }, { lenderName: 'Acme' }) })).json();
    const second = (await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'b.pdf', bytes: await makePdf(['b']) }) })).json();
    const list = (await api.app.inject({ url: '/documents' })).json();
    expect(list.map((d: { id: string; lenderName: string | null; status: string }) => [d.id, d.lenderName, d.status])).toEqual([
      [second.documentId, null, 'queued'],
      [first.documentId, 'Acme', 'queued'],
    ]);
  });

  it('reads a stored document again as a new run', async () => {
    const { documentId } = (await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'a.pdf', bytes: await makePdf(['a']) }) })).json();
    const retry = await api.app.inject({ method: 'POST', url: `/documents/${documentId}/retry` });
    expect(retry.statusCode).toBe(202);
    expect(api.started).toHaveLength(2);
    expect((await api.app.inject({ url: `/documents/${documentId}` })).json().runs).toHaveLength(2);
    expect((await api.app.inject({ method: 'POST', url: '/documents/00000000-0000-4000-8000-000000000000/retry' })).statusCode).toBe(404);
  });

  it('404s for an unknown document', async () => {
    const res = await api.app.inject({ url: '/documents/00000000-0000-4000-8000-000000000000' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('not_found');
  });
});
