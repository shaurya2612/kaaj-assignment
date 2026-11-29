import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { fieldDefinitions } from '../../schema';
import { FOREIGN_KEY, pgErrorCode, useTestDb } from '../../../test/helpers';
import { readFieldValues, readFieldValuesForMany, writeFieldValues } from '../field-values';

describe('field-values', () => {
  const db = useTestDb();

  it('writes, upserts, reads for one or many owners, and clears keys', async () => {
    await db.insert(fieldDefinitions).values({
      key: 'credit.paynet',
      label: 'PayNet',
      question: 'PayNet?',
      inputType: 'number',
      tier: 'core',
      scope: 'profile',
    });
    const b1 = randomUUID();
    const b2 = randomUUID();

    await writeFieldValues(db, 'business', b1, {
      set: { 'guarantor.fico': 710, 'credit.paynet': 660 },
      source: 'applicant',
    });
    await writeFieldValues(db, 'business', b2, {
      set: { 'guarantor.fico': 690 },
      source: 'applicant',
    });

    expect(await readFieldValues(db, 'business', b1)).toEqual({
      'guarantor.fico': 710,
      'credit.paynet': 660,
    });

    await writeFieldValues(db, 'business', b1, {
      set: { 'guarantor.fico': 735 },
      clear: ['credit.paynet'],
      source: 'follow_up',
    });

    expect(await readFieldValues(db, 'business', b1)).toEqual({ 'guarantor.fico': 735 });
    const many = await readFieldValuesForMany(db, 'business', [b1, b2]);
    expect(many.get(b1)).toEqual({ 'guarantor.fico': 735 });
    expect(many.get(b2)).toEqual({ 'guarantor.fico': 690 });
  });

  it('rejects answers referencing an unknown field definition', async () => {
    const code = await pgErrorCode(
      writeFieldValues(db, 'business', randomUUID(), { set: { 'guarantor.unknown': 123 } }),
    );
    expect(code).toBe(FOREIGN_KEY);
  });
});
