import { createDocumentRepo, loadVersion, publishVersion } from '@lender-match/db';
import type { FastifyBaseLogger } from 'fastify';
import { describe, expect, it } from 'vitest';
import { fakeFieldReviewer, saveDraft, useApi } from '../../../test/helpers';
import type { ApiDeps } from '../../deps';
import { addQuestion } from '../add-question';

const log = { warn: () => {} } as unknown as FastifyBaseLogger;
const field = { key: 'guarantor.owns_home', label: 'Owns home', question: 'Own a home?', inputType: 'boolean', scope: 'profile' };

describe('addQuestion', () => {
  const api = useApi();
  const deps = (reviewer = fakeFieldReviewer()): ApiDeps => ({
    db: api.db,
    documents: { repo: createDocumentRepo(api.db), storage: api.storage },
    trigger: async () => '',
    triggerUnderwrite: async () => '',
    triggerRecheck: async () => '',
    fieldReviewer: reviewer.reviewer,
  });

  it('saves a question that passes as provisional in the draft, checked against its purpose', async () => {
    const view = await loadVersion(api.db, await saveDraft(api.db));
    const reviewer = fakeFieldReviewer();
    const out = await addQuestion(deps(reviewer), view, { sentence: 'Homeowners only.', reason: null }, { field, useAnyway: false }, log);
    expect(out).toMatchObject({ created: true, body: { field: { key: 'guarantor.owns_home', status: 'provisional' } } });
    expect(reviewer.ctx.asked[0]).toMatchObject({ sentence: 'Homeowners only.' });
  });

  it('refuses without saving, and refuses a published version', async () => {
    const id = await saveDraft(api.db);
    const reviewer = fakeFieldReviewer();
    reviewer.ctx.next = { verdict: 'irrelevant', reason: 'No.', duplicateOf: null, suggestion: null };
    const refused = await addQuestion(deps(reviewer), await loadVersion(api.db, id), { sentence: 's', reason: null }, { field, useAnyway: false }, log);
    expect(refused).toMatchObject({ created: false, body: { field: null, review: { verdict: 'irrelevant' } } });

    await api.app.inject({ method: 'POST', url: `/unmapped/${(await loadVersion(api.db, id)).unmapped[0]!.id}/resolve`, payload: { resolution: 'manual_check' } });
    await publishVersion(api.db, id);
    await expect(addQuestion(deps(), await loadVersion(api.db, id), { sentence: 's', reason: null }, { field, useAnyway: false }, log)).rejects.toMatchObject({ code: 'not_draft' });
  });
});
