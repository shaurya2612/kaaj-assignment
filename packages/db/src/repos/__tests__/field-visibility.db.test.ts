import { describe, expect, it } from 'vitest';
import { newLender, newVersion, useTestDb } from '../../../test/helpers';
import { fieldDefinitions } from '../../schema';
import { visibleFields } from '../field-visibility';

describe('visibleFields', () => {
  const db = useTestDb();
  const keys = async (versionId?: string) => (await db.select({ key: fieldDefinitions.key }).from(fieldDefinitions).where(visibleFields(versionId))).map((f) => f.key).sort();

  it('shows active fields, plus a draft’s own provisional ones only to that draft (D-056)', async () => {
    const lender = await newLender(db);
    const [mine, other] = [await newVersion(db, lender.id, 1), await newVersion(db, lender.id, 2)];
    const provisional = (key: string, versionId: string) => ({ key, label: key, question: `${key}?`, inputType: 'boolean' as const, tier: 'extended' as const, scope: 'profile' as const, status: 'provisional' as const, introducedInVersionId: versionId });
    await db.insert(fieldDefinitions).values([provisional('guarantor.owns_home', mine.id), provisional('guarantor.has_boat', other.id)]);
    expect(await keys()).toEqual(['guarantor.fico', 'loan.amount']);
    expect(await keys(mine.id)).toEqual(['guarantor.fico', 'guarantor.owns_home', 'loan.amount']);
  });
});
