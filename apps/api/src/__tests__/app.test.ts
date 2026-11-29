import { describe, expect, it } from 'vitest';
import { memoryRepo, memoryStorage } from '../../../../packages/ingestion/test/helpers';
import { buildApp } from '../app';
import { fakeFieldReviewer } from '../../test/helpers';

const app = () =>
  buildApp({
    db: {} as never,
    documents: { repo: memoryRepo(), storage: memoryStorage() },
    trigger: async () => 'h',
    triggerUnderwrite: async () => 'uw',
    triggerRecheck: async () => 'rc',
    fieldReviewer: fakeFieldReviewer().reviewer,
  });

describe('buildApp', () => {
  it('serves OpenAPI docs listing every route (D-050)', async () => {
    const a = await app();
    const spec = (await a.inject({ url: '/docs/json' })).json();
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/documents',
        '/versions/{id}',
        '/versions/{id}/publish',
        '/rules/{id}',
        '/unmapped/{id}/resolve',
        '/lenders',
        '/taxonomy',
        '/form-fields',
        '/businesses',
        '/businesses/{id}/applications',
        '/applications',
        '/applications/{id}/withdraw',
        '/applications/{id}/submit',
        '/applications/{id}/results',
        '/applications/{id}/answers',
        '/applications/{id}/lenders/{lenderId}/questions',
        '/runs/{id}',
      ]),
    );
    expect((await a.inject({ url: '/health' })).json()).toEqual({ ok: true });
    await a.close();
  });

  it('answers unknown routes and bad params with the one error shape', async () => {
    const a = await app();
    expect((await a.inject({ url: '/nope' })).json()).toEqual({ error: { code: 'not_found', message: 'no route for GET /nope' } });
    expect((await a.inject({ url: '/versions/123' })).json().error).toMatchObject({ code: 'validation_failed', fields: [{ path: 'params.id' }] });
    await a.close();
  });
});
