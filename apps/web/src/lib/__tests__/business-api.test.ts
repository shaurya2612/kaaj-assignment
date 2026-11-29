import { describe, expect, it } from 'vitest';
import { stubApi } from '../../../test/render';
import { businessApi } from '../business-api';

describe('businessApi', () => {
  it('calls business, application, form-fields, and underwriting endpoints with expected payloads', async () => {
    const calls = stubApi({
      'GET /businesses': [{ id: 'b1', name: 'Rivera Excavation' }],
      'POST /businesses': { id: 'b1', name: 'Rivera Excavation', answers: {}, applications: [] },
      'GET /form-fields?scope=profile&tier=core': [{ key: 'business.state' }],
      'POST /applications/a1/submit': { runId: 'r1', hatchetRunId: 'h1' },
      'POST /applications/a1/answers': { savedKeys: ['credit.paynet'], affectedLenderIds: ['l1'], runId: 'r2' },
    });

    expect(await businessApi.listBusinesses()).toHaveLength(1);
    await businessApi.createBusiness({ name: 'Rivera Excavation', answers: { 'business.state': 'TX' } });
    await businessApi.formFields({ scope: 'profile', tier: 'core' });
    expect(await businessApi.submitApplication('a1')).toEqual({ runId: 'r1', hatchetRunId: 'h1' });
    expect(await businessApi.saveFollowUpAnswers('a1', { 'credit.paynet': 680 })).toMatchObject({ runId: 'r2' });
    expect(calls).toHaveLength(5);
  });
});
