import { Policy } from '@lender-match/core';
import { asc, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { newLender, newVersion, useTestDb } from '../../../test/helpers';
import { lenders, policyDocuments, policyVersions, programs, rules, unmappedClauses } from '../../schema';
import { createExtractionRunRepo } from '../extraction-run-repo';
import { saveDraftVersion } from '../save-draft-version';

const policy = Policy.parse({
  lender: { slug: 'northwind', name: 'Northwind' },
  programs: [{ key: 'gold', name: 'Gold', rank: 1, source: { page: 1, quote: 'Gold' } }],
  rules: [
    { program: 'gold', operator: 'min', field: 'guarantor.fico', value: 720, severity: 'hard', source: { page: 1, quote: 'FICO 720' }, flags: [{ code: 'x', message: 'y' }], confidence: 90 },
    { program: null, operator: 'max', field: 'loan.amount', value: 350000, severity: 'hard' },
  ],
  unmapped: [{ source: { page: 2, quote: 'Homeowners only' }, reason: 'no field', kind: 'field', term: 'homeownership' }],
  coreChecklist: [{ field: 'guarantor.fico', status: 'covered' }],
});

describe('saveDraftVersion', () => {
  const db = useTestDb();
  let documentId: string;
  let extractionRunId: string;
  beforeEach(async () => {
    const [doc] = await db.insert(policyDocuments).values({ filename: 'nw.pdf', sha256: 'a'.repeat(64), storagePath: 'p', sizeBytes: 1 }).returning();
    documentId = doc!.id;
    extractionRunId = (await createExtractionRunRepo(db).create(documentId)).id;
  });

  it('saves programs, rules and clauses in order, as version 1 of a lender it creates (D-049)', async () => {
    const saved = await saveDraftVersion(db, { policy, documentId, extractionRunId, changeNote: 'Extracted from nw.pdf' });
    expect(saved).toMatchObject({ versionNo: 1, created: true });
    const [version] = await db.select().from(policyVersions).where(eq(policyVersions.id, saved.policyVersionId));
    expect(version).toMatchObject({ status: 'draft', sourceDocumentId: documentId, extractionRunId, changeNote: 'Extracted from nw.pdf', coreChecklist: policy.coreChecklist });
    expect(await db.select({ slug: lenders.slug, name: lenders.name }).from(lenders)).toEqual([{ slug: 'northwind', name: 'Northwind' }]);
    const [gold] = await db.select().from(programs);
    const saved_rules = await db.select().from(rules).orderBy(asc(rules.position));
    expect(saved_rules.map((r) => [r.position, r.programId, r.field, r.value, r.confidence, r.flags])).toEqual([
      [0, gold!.id, 'guarantor.fico', 720, 90, [{ code: 'x', message: 'y' }]],
      [1, null, 'loan.amount', 350000, null, []],
    ]);
    expect(await db.select({ term: unmappedClauses.term, kind: unmappedClauses.kind }).from(unmappedClauses)).toEqual([{ term: 'homeownership', kind: 'field' }]);
    const [doc] = await db.select().from(policyDocuments);
    expect(doc!.lenderId).toBe(saved.lenderId);
  });

  it('returns the same draft when saved twice for one extraction run', async () => {
    const first = await saveDraftVersion(db, { policy, documentId, extractionRunId });
    const second = await saveDraftVersion(db, { policy, documentId, extractionRunId });
    expect(second).toEqual({ ...first, created: false });
    expect(await db.$count(policyVersions)).toBe(1);
    expect(await db.$count(rules)).toBe(2);
  });

  it("uses the document's lender and numbers the draft after its existing versions", async () => {
    const lender = await newLender(db, 'northwind-bank');
    await newVersion(db, lender.id, 1, 'published');
    await db.update(policyDocuments).set({ lenderId: lender.id });
    const saved = await saveDraftVersion(db, { policy, documentId, extractionRunId });
    expect(saved).toMatchObject({ lenderId: lender.id, versionNo: 2 });
    expect(await db.$count(lenders)).toBe(1);
  });

  it('finds an existing lender by the extracted slug instead of creating another', async () => {
    const lender = await newLender(db, 'northwind');
    expect((await saveDraftVersion(db, { policy, documentId, extractionRunId })).lenderId).toBe(lender.id);
  });

  it('saves nothing when a rule cannot be stored', async () => {
    const bad = { ...policy, rules: [{ ...policy.rules[0]!, field: 'guarantor.not_a_field' }] } as Policy;
    await expect(saveDraftVersion(db, { policy: bad, documentId, extractionRunId })).rejects.toThrow();
    expect(await db.$count(policyVersions)).toBe(0);
    expect(await db.$count(lenders)).toBe(0);
  });
});
