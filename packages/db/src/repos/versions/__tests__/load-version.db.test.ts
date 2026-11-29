import { describe, expect, it } from 'vitest';
import { saveTestDraft, useTestDb } from '../../../../test/helpers';
import { loadVersion, toPortablePolicy } from '../load-version';

describe('loadVersion', () => {
  const db = useTestDb();

  it('reads a saved version back in the portable shape, with row ids and programs by key', async () => {
    const { policyVersionId } = await saveTestDraft(db);
    const view = await loadVersion(db, policyVersionId);
    expect(view).toMatchObject({ id: policyVersionId, status: 'draft', lender: { slug: 'acme', name: 'Acme' } });
    expect(view.programs.map((p) => [p.key, typeof p.id])).toEqual([['gold', 'string'], ['silver', 'string']]);
    expect(view.rules.map((r) => [r.program, r.value, r.source?.quote ?? null])).toEqual([
      ['gold', 720, 'Minimum FICO 720 680'],
      ['silver', 680, null],
      [null, 250000, null],
    ]);
    expect(view.unmapped[0]).toMatchObject({ term: 'homeownership', resolution: null, resolutionNote: null });
  });

  it('throws NotFoundError for an unknown version', async () => {
    await expect(loadVersion(db, '00000000-0000-4000-8000-000000000000')).rejects.toThrow('version 00000000-0000-4000-8000-000000000000 not found');
  });
});

describe('toPortablePolicy', () => {
  const db = useTestDb();

  it('drops ids and resolution state, leaving what the core diff and impact code reads', async () => {
    const view = await loadVersion(db, (await saveTestDraft(db)).policyVersionId);
    const policy = toPortablePolicy(view);
    expect(policy.lender).toEqual({ slug: 'acme', name: 'Acme' });
    expect('id' in policy.rules[0]!).toBe(false);
    expect('original' in policy.rules[0]!).toBe(false);
    expect(Object.keys(policy.unmapped[0]!)).not.toContain('resolution');
  });
});
