import { describe, expect, it } from 'vitest';
import { newLender, useTestDb } from '../../../../../packages/db/test/helpers';
import { uploadLender } from '../upload-lender';

const field = (value: string) => ({ value });

describe('uploadLender', () => {
  const db = useTestDb();

  it('uses an existing lender by id for a policy update, and 404s for an unknown one', async () => {
    const lender = await newLender(db, 'acme');
    expect(await uploadLender(db, { lenderId: field(lender.id) })).toEqual({ id: lender.id, created: false });
    await expect(uploadLender(db, { lenderId: field('00000000-0000-4000-8000-000000000000') })).rejects.toMatchObject({ name: 'NotFoundError' });
    await expect(uploadLender(db, { lenderId: field('acme') })).rejects.toMatchObject({ fields: [{ path: 'body.lenderId' }] });
  });

  it('finds a lender by name through its slug, or creates it (D-051)', async () => {
    const created = await uploadLender(db, { lenderName: field('Stearns Bank') });
    expect(created?.created).toBe(true);
    expect(await uploadLender(db, { lenderName: field('stearns bank') })).toEqual({ id: created!.id, created: false });
  });

  it('returns null with no lender, and refuses both or a name without letters', async () => {
    expect(await uploadLender(db, {})).toBeNull();
    expect(await uploadLender(db, { lenderName: field('   ') })).toBeNull();
    await expect(uploadLender(db, { lenderName: field('---') })).rejects.toMatchObject({ fields: [{ path: 'body.lenderName' }] });
    await expect(uploadLender(db, { lenderId: field('x'), lenderName: field('y') })).rejects.toMatchObject({ fields: [{ path: 'body.lenderName' }] });
  });
});
