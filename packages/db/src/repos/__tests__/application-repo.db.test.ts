import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { loanApplications } from '../../schema';
import { useTestDb } from '../../../test/helpers';
import { createApplicationRepo } from '../application-repo';
import { createBusinessRepo } from '../business-repo';
import { readFieldValues } from '../field-values';

describe('createApplicationRepo', () => {
  const db = useTestDb();
  const businesses = createBusinessRepo(db);
  const apps = createApplicationRepo(db);

  it('creates, updates, merges business profile answers, withdraws, and refuses deleting submitted apps', async () => {
    const biz = await businesses.create({ name: 'Summit Freight', answers: { 'guarantor.fico': 705 } });
    const draft = await apps.create(biz.id, { set: { 'loan.amount': 85000 } });

    expect(draft.businessName).toBe('Summit Freight');
    expect(draft.answers).toEqual({ 'guarantor.fico': 705, 'loan.amount': 85000 });
    expect(draft.grouped.loan).toEqual({ amount: 85000 });

    const updated = await apps.update(draft.id, { set: { 'loan.amount': 90000 } });
    expect(updated.answers['loan.amount']).toBe(90000);

    const listed = await apps.list(biz.id);
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ id: draft.id, amount: 90000, status: 'draft' });

    await db.update(loanApplications).set({ status: 'submitted', submittedAt: new Date() }).where(eq(loanApplications.id, draft.id));
    await expect(apps.remove(draft.id)).rejects.toMatchObject({ name: 'ConflictError', code: 'not_draft' });

    const withdrawn = await apps.withdraw(draft.id);
    expect(withdrawn.status).toBe('withdrawn');
    expect(withdrawn.withdrawnAt).toBeInstanceOf(Date);
    await expect(apps.update(draft.id, { set: { 'loan.amount': 100000 } })).rejects.toMatchObject({
      name: 'ConflictError',
      code: 'withdrawn',
    });

    const removable = await apps.create(biz.id, { set: { 'loan.amount': 25000 } });
    await apps.remove(removable.id);
    await expect(apps.get(removable.id)).rejects.toMatchObject({ name: 'NotFoundError' });
    expect(await readFieldValues(db, 'application', removable.id)).toEqual({});
  });
});
