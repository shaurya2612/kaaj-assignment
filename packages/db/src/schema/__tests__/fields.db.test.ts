import { describe, expect, it } from 'vitest';
import { CHECK, pgErrorCode, useTestDb } from '../../../test/helpers';
import { fieldDefinitions } from '../fields';

describe('fields (D-027, D-030)', () => {
  const db = useTestDb();
  const base = { key: 'equipment.year', label: 'Year', question: 'Model year?', inputType: 'number' as const };
  const derivedFrom = { fields: ['equipment.year'], description: 'Run year minus model year' };

  it('requires a scope for asked fields', async () => {
    expect(await pgErrorCode(db.insert(fieldDefinitions).values({ ...base, tier: 'core' }))).toBe(CHECK);
    await db.insert(fieldDefinitions).values({ ...base, tier: 'core', scope: 'deal', enrichableFrom: ['document'] });
  });

  it('forbids a scope on derived fields and requires derivedFrom', async () => {
    const derived = { ...base, key: 'equipment.age_years', tier: 'derived' as const };
    expect(await pgErrorCode(db.insert(fieldDefinitions).values({ ...derived, scope: 'deal', derivedFrom }))).toBe(CHECK);
    expect(await pgErrorCode(db.insert(fieldDefinitions).values(derived))).toBe(CHECK);
    await db.insert(fieldDefinitions).values({ ...derived, derivedFrom });
  });
});
