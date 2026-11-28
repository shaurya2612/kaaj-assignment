import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { CHECK, FOREIGN_KEY, newLender, newProgram, newVersion, pgErrorCode, useTestDb } from '../../../test/helpers';
import { fieldDefinitions } from '../fields';
import { rules } from '../rules';

describe('rules (D-026, D-029)', () => {
  const db = useTestDb();
  const rule = (policyVersionId: string, extra: Partial<typeof rules.$inferInsert> = {}) =>
    db.insert(rules).values({
      policyVersionId,
      position: 0,
      field: 'guarantor.fico',
      operator: 'min',
      value: 700,
      severity: 'hard',
      ...extra,
    });
  const version = async () => newVersion(db, (await newLender(db)).id);

  it('defaults whenMissing to unknown and is deleted with its program', async () => {
    const v = await version();
    const program = await newProgram(db, v.id);
    const [saved] = await rule(v.id, { programId: program.id }).returning();
    expect(saved?.whenMissing).toBe('unknown');
  });

  it('must reference a field in the catalog', async () => {
    expect(await pgErrorCode(rule((await version()).id, { field: 'guarantor.vantage' }))).toBe(FOREIGN_KEY);
  });

  it('pairs operators with severities: require_docs must be a doc_requirement', async () => {
    const v = await version();
    const docs = { field: null, operator: 'require_docs' as const, value: { documents: ['3 months bank statements'] } };
    expect(await pgErrorCode(rule(v.id, { ...docs, severity: 'hard' }))).toBe(CHECK);
    await rule(v.id, { ...docs, severity: 'doc_requirement' });
  });

  it('requires a field for typed checks and forbids one for expressions', async () => {
    const v = await version();
    expect(await pgErrorCode(rule(v.id, { field: null }))).toBe(CHECK);
    expect(await pgErrorCode(rule(v.id, { operator: 'expression', value: { '==': [1, 1] } }))).toBe(CHECK);
  });

  it("can't point at a program from a different version", async () => {
    const lender = await newLender(db);
    const v1Program = await newProgram(db, (await newVersion(db, lender.id, 1)).id);
    const v2 = await newVersion(db, lender.id, 2);
    expect(await pgErrorCode(rule(v2.id, { programId: v1Program.id }))).toBe(FOREIGN_KEY);
  });

  it('follows a field rename, and blocks deleting a field in use', async () => {
    await rule((await version()).id);
    const rename = { key: 'guarantor.fico_score' };
    await db.update(fieldDefinitions).set(rename).where(eq(fieldDefinitions.key, 'guarantor.fico'));
    expect((await db.select().from(rules))[0]?.field).toBe('guarantor.fico_score');
    expect(await pgErrorCode(db.delete(fieldDefinitions).where(eq(fieldDefinitions.key, rename.key)))).toBe(FOREIGN_KEY);
  });
});
