import { describe, expect, it } from 'vitest';
import { fieldDefinitions, loanApplications } from '../../schema';
import { useTestDb } from '../../../test/helpers';
import { createBusinessRepo } from '../business-repo';

describe('createBusinessRepo', () => {
  const db = useTestDb();
  const repo = createBusinessRepo(db);

  it('creates, updates, retrieves grouped answers/models, and lists businesses with latest request', async () => {
    await db.insert(fieldDefinitions).values([
      { key: 'business.state', label: 'State', question: 'State?', inputType: 'select', optionsSource: 'us_states', tier: 'core', scope: 'profile' },
      { key: 'business.industry', label: 'Industry', question: 'Industry?', inputType: 'select', optionsSource: 'taxonomy:industry', tier: 'core', scope: 'profile' },
      { key: 'guarantor.owns_home', label: 'Owns home', question: 'Owns home?', inputType: 'boolean', tier: 'extended', scope: 'profile' },
    ]);

    const created = await repo.create({
      name: 'Rivera Excavation',
      answers: { 'business.state': 'TX', 'guarantor.fico': 715, 'guarantor.owns_home': true },
    });
    expect(created.name).toBe('Rivera Excavation');
    expect(created.grouped.business).toEqual({ state: 'TX' });
    expect(created.grouped.guarantor).toEqual({ fico: 715 });
    expect(created.grouped.extended).toEqual({ 'guarantor.owns_home': true });
    expect(created.models.guarantor.fico).toBe(715);

    const [app] = await db.insert(loanApplications).values({ businessId: created.id, status: 'draft' }).returning();
    const updated = await repo.update(created.id, {
      name: 'Rivera Excavation LLC',
      set: { 'guarantor.fico': 725 },
      clear: ['guarantor.owns_home'],
    });
    expect(updated.name).toBe('Rivera Excavation LLC');
    expect(updated.answers).toEqual({ 'business.state': 'TX', 'guarantor.fico': 725 });
    expect(updated.applications.map((a) => a.id)).toEqual([app!.id]);

    const list = await repo.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: created.id,
      name: 'Rivera Excavation LLC',
      state: 'TX',
      industry: null,
      latestApplication: { id: app!.id, status: 'draft' },
    });
  });

  it('throws NotFoundError for unknown business id', async () => {
    await expect(repo.get('00000000-0000-4000-8000-000000000000')).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});
