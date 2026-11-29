/**
 * Which lender an upload is for (D-051): an existing lender by id (a policy update), or a name, which
 * finds the lender with the same slug or creates it. Neither means the lender is taken from the PDF
 * when the draft is saved (D-049). Giving both is refused. `created` says the lender is new, so the
 * caller can remove it again if the upload is refused.
 */
import { createLenderRepo, type Database } from '@lender-match/db';
import { lenderSlug } from '@lender-match/ingestion';
import { z } from 'zod';
import { ValidationError } from '../errors';

const text = (field: unknown): string | null => {
  const value = (field as { value?: unknown } | undefined)?.value;
  return typeof value === 'string' && value.trim() ? value.trim() : null;
};

export type UploadLender = { id: string; created: boolean } | null;

export async function uploadLender(db: Database, fields: Record<string, unknown>): Promise<UploadLender> {
  const lenderId = text(fields.lenderId);
  const lenderName = text(fields.lenderName);
  if (lenderId && lenderName) throw new ValidationError([{ path: 'body.lenderName', message: 'send lenderId or lenderName, not both' }]);
  const lenders = createLenderRepo(db);
  if (lenderId) {
    if (!z.uuid().safeParse(lenderId).success) throw new ValidationError([{ path: 'body.lenderId', message: 'must be a lender id' }]);
    return { id: (await lenders.get(lenderId)).id, created: false };
  }
  if (lenderName) {
    if (!/[a-z0-9]/i.test(lenderName)) throw new ValidationError([{ path: 'body.lenderName', message: 'must contain letters or digits' }]);
    const { id, created } = await lenders.ensure({ slug: lenderSlug(lenderName), name: lenderName });
    return { id, created };
  }
  return null;
}
