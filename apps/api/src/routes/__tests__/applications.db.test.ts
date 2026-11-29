import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { loanApplications } from '@lender-match/db';
import { useApi } from '../../../test/helpers';

describe('applicationRoutes', () => {
  const api = useApi();

  it('creates, updates, filters, withdraws, and deletes draft loan requests', async () => {
    const bizRes = await api.app.inject({
      method: 'POST',
      url: '/businesses',
      payload: { name: 'Northwind Timber', answers: { 'business.state': 'TX', 'guarantor.fico': 710 } },
    });
    const businessId = bizRes.json().id;

    const invalid = await api.app.inject({
      method: 'POST',
      url: `/businesses/${businessId}/applications`,
      payload: { answers: { 'guarantor.fico': 720, 'equipment.year': 1800 } },
    });
    expect(invalid.statusCode).toBe(422);
    expect(invalid.json().error.fields).toEqual([
      { path: 'body.answers.guarantor.fico', message: 'expected a deal field, got profile' },
      { path: 'body.answers.equipment.year', message: expect.stringMatching(/^Enter a number from 1900 to \d{4}\.$/) },
    ]);

    const created = await api.app.inject({
      method: 'POST',
      url: `/businesses/${businessId}/applications`,
      payload: { answers: { 'deal.has_guarantor': true, 'loan.amount': 120000, 'equipment.type': 'construction_equipment_heavy' } },
    });
    expect(created.statusCode).toBe(201);
    const appId = created.json().id;
    expect(created.json().grouped.guarantor).toEqual({ fico: 710 });
    expect(created.json().grouped.loan).toEqual({ has_guarantor: true, amount: 120000 });

    const updated = await api.app.inject({
      method: 'PATCH',
      url: `/applications/${appId}`,
      payload: { answers: { 'loan.term_months': 48 } },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().answers['loan.term_months']).toBe(48);

    const listed = await api.app.inject({ url: `/applications?businessId=${businessId}` });
    expect(listed.statusCode).toBe(200);
    expect(listed.json()).toHaveLength(1);
    expect(listed.json()[0]).toMatchObject({ id: appId, amount: 120000, equipmentType: 'construction_equipment_heavy' });

    await api.db.update(loanApplications).set({ status: 'submitted', submittedAt: new Date() }).where(eq(loanApplications.id, appId));
    expect((await api.app.inject({ method: 'DELETE', url: `/applications/${appId}` })).statusCode).toBe(409);

    const withdrawn = await api.app.inject({ method: 'POST', url: `/applications/${appId}/withdraw` });
    expect(withdrawn.statusCode).toBe(200);
    expect(withdrawn.json().status).toBe('withdrawn');
    expect((await api.app.inject({ method: 'PATCH', url: `/applications/${appId}`, payload: { answers: { 'loan.amount': 90000 } } })).statusCode).toBe(409);

    const draft2 = await api.app.inject({ method: 'POST', url: `/businesses/${businessId}/applications`, payload: { answers: {} } });
    expect((await api.app.inject({ method: 'DELETE', url: `/applications/${draft2.json().id}` })).statusCode).toBe(204);
  });
});
