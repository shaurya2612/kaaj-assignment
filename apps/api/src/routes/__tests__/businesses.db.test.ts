import { FieldDefinition } from '@lender-match/core';
import { createCatalogRepo } from '@lender-match/db';
import { describe, expect, it } from 'vitest';
import { saveDraft, useApi } from '../../../test/helpers';

describe('businessRoutes', () => {
  const api = useApi();

  it('creates, updates, retrieves, and lists businesses with profile validation', async () => {
    const bad = await api.app.inject({
      method: 'POST',
      url: '/businesses',
      payload: { name: 'Bad Co', answers: { 'guarantor.fico': 200, 'loan.amount': 50000 } },
    });
    expect(bad.statusCode).toBe(422);
    expect(bad.json().error.fields).toEqual([
      { path: 'body.answers.guarantor.fico', message: 'Enter a number from 300 to 850.' },
      { path: 'body.answers.loan.amount', message: 'expected a profile field, got deal' },
    ]);

    const created = await api.app.inject({
      method: 'POST',
      url: '/businesses',
      payload: {
        name: 'Rivera Excavation',
        answers: { 'business.state': 'TX', 'business.industry': 'construction', 'guarantor.fico': 715 },
      },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id;
    expect(created.json().grouped.business).toEqual({ state: 'TX', industry: 'construction' });
    expect(created.json().models.guarantor.fico).toBe(715);

    const patched = await api.app.inject({
      method: 'PATCH',
      url: `/businesses/${id}`,
      payload: { name: 'Rivera Excavation LLC', answers: { 'guarantor.fico': 730 } },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().name).toBe('Rivera Excavation LLC');
    expect(patched.json().answers['guarantor.fico']).toBe(730);

    const listed = await api.app.inject({ url: '/businesses' });
    expect(listed.statusCode).toBe(200);
    expect(listed.json()).toEqual([
      expect.objectContaining({ id, name: 'Rivera Excavation LLC', state: 'TX', industry: 'construction', latestApplication: null }),
    ]);

    expect((await api.app.inject({ url: '/businesses/00000000-0000-4000-8000-000000000000' })).statusCode).toBe(404);
  });

  it('hides and rejects provisional fields from unpublished drafts (D-056)', async () => {
    const draftId = await saveDraft(api.db);
    await createCatalogRepo(api.db).createField(
      FieldDefinition.parse({
        key: 'guarantor.draft_only_flag',
        label: 'Draft only flag',
        question: 'Draft only?',
        inputType: 'boolean',
        tier: 'extended',
        scope: 'profile',
      }),
      draftId,
    );

    const formFields = (await api.app.inject({ url: '/form-fields?scope=profile' })).json();
    expect(formFields.map((f: { key: string }) => f.key)).not.toContain('guarantor.draft_only_flag');

    const rejected = await api.app.inject({
      method: 'POST',
      url: '/businesses',
      payload: { name: 'Isolated Co', answers: { 'guarantor.draft_only_flag': true } },
    });
    expect(rejected.statusCode).toBe(422);
    expect(rejected.json().error.fields[0].path).toBe('body.answers.guarantor.draft_only_flag');
  });
});
