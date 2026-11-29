import { describe, expect, it } from 'vitest';
import { makePdf } from '../../../../../packages/ingestion/test/helpers';
import { multipart, useApi } from '../../../test/helpers';

describe('documentFileRoutes', () => {
  const api = useApi();

  it('serves the stored PDF inline, byte for byte', async () => {
    const bytes = await makePdf(['Minimum FICO 700']);
    const { documentId } = (await api.app.inject({ method: 'POST', url: '/documents', ...multipart({ name: 'acme policy, v2.pdf', bytes }) })).json();
    const res = await api.app.inject({ url: `/documents/${documentId}/file` });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toBe('inline; filename="acme policy_ v2.pdf"');
    expect(new Uint8Array(res.rawPayload)).toEqual(bytes);
  });

  it('answers 404 in the error shape for an unknown document', async () => {
    const res = await api.app.inject({ url: '/documents/00000000-0000-4000-8000-000000000000/file' });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('not_found');
  });
});
