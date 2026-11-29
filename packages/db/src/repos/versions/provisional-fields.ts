/**
 * The life of a question added while reviewing a draft (D-056). It stays provisional until that
 * draft is published; publishing activates every provisional field the draft's rules use, and a
 * provisional field no rule uses any more is deleted, so an undone decision leaves nothing behind.
 */
import { sql } from 'drizzle-orm';
import { fieldDefinitions, rules } from '../../schema';
import type { Tx } from './draft-guard';

/** Deletes the provisional fields `versionId` introduced that no rule uses. */
export async function dropUnusedProvisionalFields(tx: Tx, versionId: string): Promise<void> {
  await tx.execute(sql`
    DELETE FROM ${fieldDefinitions} f
    WHERE f.status = 'provisional' AND f.introduced_in_version_id = ${versionId}
      AND NOT EXISTS (SELECT 1 FROM ${rules} r WHERE r.field = f.key)`);
}

/** On publish: the provisional fields the version's rules use become active; the rest are dropped. */
export async function settleProvisionalFields(tx: Tx, versionId: string): Promise<void> {
  await tx.execute(sql`
    UPDATE ${fieldDefinitions} SET status = 'active', introduced_in_version_id = NULL, updated_at = now()
    WHERE status = 'provisional' AND key IN (SELECT field FROM ${rules} WHERE policy_version_id = ${versionId} AND field IS NOT NULL)`);
  await dropUnusedProvisionalFields(tx, versionId);
}
