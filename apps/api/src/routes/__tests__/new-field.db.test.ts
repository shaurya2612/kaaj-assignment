import { describe, expect, it } from 'vitest';
import { saveDraft, useApi } from '../../../test/helpers';

describe('newFieldRoutes', () => {
  const api = useApi();
  const setup = async () => {
    const id = await saveDraft(api.db);
    const clause = (await api.app.inject({ url: `/versions/${id}` })).json().unmapped[0];
    return { id, clause };
  };
  const field = (f: object = {}) => ({ key: 'guarantor.owns_home', label: 'Owns home', question: 'Does the guarantor own their home?', inputType: 'boolean', scope: 'profile', ...f });
  const post = (clauseId: string, payload: object) => api.app.inject({ method: 'POST', url: `/unmapped/${clauseId}/new-field`, payload });
  const keys = async () => (await api.app.inject({ url: '/field-definitions' })).json().map((f: { key: string }) => f.key);

  it('saves a question that passes the check, as an extended field from the document (D-055)', async () => {
    const { clause } = await setup();
    const res = await post(clause.id, { field: field({ tier: 'core' }) });
    expect(res.statusCode).toBe(201);
    expect(res.json().field).toMatchObject({ key: 'guarantor.owns_home', tier: 'extended', createdFromDocumentId: expect.any(String) });
    expect(api.fieldReview.asked).toEqual([{ sentence: 'Homeowners only.', reason: 'no field', field: expect.objectContaining({ label: 'Owns home' }) }]);
    expect(api.fieldReview.saved).toBe(1);
  });

  it('keeps the question provisional, inside its draft, until the draft is published (D-056)', async () => {
    const { id, clause } = await setup();
    expect((await post(clause.id, { field: field() })).json().field).toMatchObject({ status: 'provisional' });
    expect(await keys()).not.toContain('guarantor.owns_home');
    const inDraft = (await api.app.inject({ url: `/field-definitions?versionId=${id}` })).json().map((f: { key: string }) => f.key);
    expect(inDraft).toContain('guarantor.owns_home');

    const rule = { operator: 'is_true', field: 'guarantor.owns_home', severity: 'hard', program: null };
    expect((await api.app.inject({ method: 'POST', url: `/unmapped/${clause.id}/resolve`, payload: { resolution: 'new_field', rule } })).statusCode).toBe(200);
    expect((await api.app.inject({ method: 'POST', url: `/versions/${id}/publish` })).statusCode).toBe(200);
    expect(await keys()).toContain('guarantor.owns_home');
  });

  it('removes the question again when its decision is undone', async () => {
    const { clause } = await setup();
    await post(clause.id, { field: field() });
    const rule = { operator: 'is_true', field: 'guarantor.owns_home', severity: 'hard', program: null };
    await api.app.inject({ method: 'POST', url: `/unmapped/${clause.id}/resolve`, payload: { resolution: 'new_field', rule } });
    await api.app.inject({ method: 'POST', url: `/unmapped/${clause.id}/reopen` });
    expect((await post(clause.id, { field: field() })).statusCode).toBe(201); // the key is free again
  });

  it('refuses an unrelated question and says why, saving nothing', async () => {
    const { clause } = await setup();
    api.fieldReview.next = { verdict: 'irrelevant', reason: 'Food has nothing to do with homeownership.', duplicateOf: null, suggestion: { label: 'Owns home', question: 'Does the guarantor own their home?' } };
    const res = await post(clause.id, { field: field({ key: 'loan.likes_hamburgers', label: 'Likes hamburgers', question: 'Do you like hamburgers?' }) });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ field: null, review: { verdict: 'irrelevant', suggestion: { label: 'Owns home' } } });
    expect(await keys()).not.toContain('loan.likes_hamburgers');
  });

  it('refuses a protected characteristic from the fixed list without asking the model', async () => {
    const { clause } = await setup();
    const res = await post(clause.id, { field: field({ key: 'guarantor.is_married', label: 'Married', question: 'Is the guarantor married?' }) });
    expect(res.json()).toMatchObject({ field: null, review: { verdict: 'fair_lending', reason: expect.stringContaining('marital status') } });
    expect(api.fieldReview.asked).toEqual([]);
  });

  it('saves a repeat of an existing question only when the reviewer says so', async () => {
    const { clause } = await setup();
    api.fieldReview.next = { verdict: 'duplicate', reason: 'Same thing.', duplicateOf: { key: 'loan.amount', label: 'Loan amount', question: 'How much?' }, suggestion: null };
    expect((await post(clause.id, { field: field() })).json()).toMatchObject({ field: null, review: { verdict: 'duplicate', duplicateOf: { key: 'loan.amount' } } });
    expect((await post(clause.id, { field: field(), useAnyway: true })).statusCode).toBe(201);
  });

  it('rejects a key already in the catalog, and a clause already decided', async () => {
    const { clause } = await setup();
    expect((await post(clause.id, { field: field({ key: 'loan.amount', label: 'Loan size' }) })).statusCode).toBe(422);
    await api.app.inject({ method: 'POST', url: `/unmapped/${clause.id}/resolve`, payload: { resolution: 'manual_check' } });
    const decided = await post(clause.id, { field: field() });
    expect(decided.statusCode).toBe(409);
    expect(decided.json().error.code).toBe('already_resolved');
  });

  it('checks a question for a rule added without a sentence against the reviewer’s note (D-059)', async () => {
    const { id } = await setup();
    const res = await api.app.inject({ method: 'POST', url: `/versions/${id}/new-field`, payload: { field: field(), reviewerSource: 'Lender email: homeowners only' } });
    expect(res.statusCode).toBe(201);
    expect(api.fieldReview.asked[0]).toMatchObject({ sentence: 'Lender email: homeowners only' });
    const noNote = await api.app.inject({ method: 'POST', url: `/versions/${id}/new-field`, payload: { field: field({ key: 'guarantor.x', label: 'X' }), reviewerSource: ' ' } });
    expect(noNote.statusCode).toBe(422);
  });
});
