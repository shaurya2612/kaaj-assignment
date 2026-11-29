import { describe, expect, it } from 'vitest';
import { draftPolicy, saveDraft, useApi } from '../../../test/helpers';
import { versionWithContradictions } from '../version-flags';

describe('versionWithContradictions', () => {
  const api = useApi();

  it('flags both rules of a clash on every read, and clears them once one is fixed', async () => {
    const policy = draftPolicy();
    // Lender-wide "at most $250,000" against Gold's new "at least $300,000".
    policy.rules.push({ program: 'gold', operator: 'min', field: 'loan.amount', value: 300000, severity: 'hard', source: { page: 1, quote: 'Maximum amount $250,000' } });
    const id = await saveDraft(api.db, policy);

    const view = await versionWithContradictions(api.db, id);
    const clashing = view.rules.filter((r) => r.flags.some((f) => f.code === 'contradicts'));
    expect(clashing.map((r) => r.value)).toEqual([250000, 300000]);
    expect(clashing[0]!.flags.find((f) => f.code === 'contradicts')!.message).toBe('No deal can meet both this and “Gold — Required: Loan amount at least $300,000”.');

    const fixed = clashing[1]!;
    const patched = await api.app.inject({ method: 'PATCH', url: `/rules/${fixed.id}`, payload: { value: 100000 } });
    expect(patched.statusCode).toBe(200);
    const after = (await api.app.inject({ url: `/versions/${id}` })).json();
    expect(after.rules.flatMap((r: { flags: { code: string }[] }) => r.flags.map((f) => f.code))).not.toContain('contradicts');
  });
});
