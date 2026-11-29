/** Only drafts can change (D-010): every edit first loads its version and checks it is a draft. */
import { eq } from 'drizzle-orm';
import type { Database } from '../../client';
import { policyVersions, programs } from '../../schema';
import { ConflictError, InvalidError, NotFoundError } from './errors';

export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

export async function requireDraft(tx: Tx, versionId: string) {
  const [version] = await tx.select().from(policyVersions).where(eq(policyVersions.id, versionId)).for('update');
  if (!version) throw new NotFoundError('version', versionId);
  if (version.status !== 'draft') {
    throw new ConflictError('not_draft', `version ${version.versionNo} is ${version.status}; clone it into a new draft to make changes`);
  }
  return version;
}

/** The row id of the program with this key in the version, or null for a lender-wide rule. */
export async function programIdFor(tx: Tx, versionId: string, key: string | null): Promise<string | null> {
  if (key === null) return null;
  const rows = await tx.select({ id: programs.id, key: programs.key }).from(programs).where(eq(programs.policyVersionId, versionId));
  const match = rows.find((p) => p.key === key);
  if (!match) throw new InvalidError(`program "${key}" isn't in this version`);
  return match.id;
}
