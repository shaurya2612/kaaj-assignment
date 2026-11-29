import { describe, expect, it } from 'vitest';
import { newLender, useTestDb } from '../../../test/helpers';
import { SEED } from '../../../test/lender-seed';
import { createCatalogRepo } from '../../repos/catalog-repo';
import { loadVersion } from '../../repos/versions';
import { saveSeedVersion } from '../save-seed-version';

describe('saveSeedVersion', () => {
  const db = useTestDb();

  it('saves the seed as the lender’s next draft, with programs, rules and decided clauses', async () => {
    await createCatalogRepo(db).createField(SEED.fields[0]!);
    const lender = await newLender(db, 'north-bank');
    const view = await loadVersion(db, await saveSeedVersion(db, lender.id, SEED));
    expect(view).toMatchObject({ status: 'draft', versionNo: 1, sourceDocumentId: null });
    expect(view.programs.map((p) => p.key)).toEqual(['tier_1']);
    expect(view.rules.map((r) => r.program)).toEqual(['tier_1', null, null, null]);
    expect(view.unmapped.map((c) => [c.resolution, c.resolutionNote])).toEqual([['new_field', null], [null, null], ['dismissed', 'Boilerplate, not a rule.']]);
    expect(view.unmapped[2]!.resolvedAt).toBeInstanceOf(Date);
  });
});
