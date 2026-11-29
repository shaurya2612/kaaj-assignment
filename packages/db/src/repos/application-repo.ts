/** Loan requests belonging to businesses and their deal-level answers. */
import { groupAnswers, toBriefModels, type FieldTier } from '@lender-match/core';
import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../client';
import { businesses, fieldDefinitions, fieldValues, loanApplications } from '../schema';
import { readFieldValues, readFieldValuesForMany, writeFieldValues, type FieldValueWrite } from './field-values';
import { ConflictError, NotFoundError } from './versions/errors';

const appSummary = {
  id: loanApplications.id,
  businessId: loanApplications.businessId,
  businessName: businesses.name,
  status: loanApplications.status,
  submittedAt: loanApplications.submittedAt,
  withdrawnAt: loanApplications.withdrawnAt,
  createdAt: loanApplications.createdAt,
  updatedAt: loanApplications.updatedAt,
};

export function createApplicationRepo(db: Database) {
  return {
    /** Lists loan requests (optionally for one business) with summary deal values. */
    async list(businessId?: string) {
      const base = db
        .select(appSummary)
        .from(loanApplications)
        .innerJoin(businesses, eq(businesses.id, loanApplications.businessId));
      const rows = await (businessId ? base.where(eq(loanApplications.businessId, businessId)) : base).orderBy(
        desc(loanApplications.createdAt),
      );
      if (!rows.length) return [];
      const dealMap = await readFieldValuesForMany(db, 'application', rows.map((r) => r.id));
      return rows.map((r) => {
        const deal = dealMap.get(r.id) ?? {};
        return {
          ...r,
          amount: typeof deal['loan.amount'] === 'number' ? deal['loan.amount'] : null,
          equipmentType: typeof deal['equipment.type'] === 'string' ? deal['equipment.type'] : null,
        };
      });
    },

    /** Reads one loan request together with merged profile and deal answers. */
    async get(id: string) {
      const [row] = await db
        .select(appSummary)
        .from(loanApplications)
        .innerJoin(businesses, eq(businesses.id, loanApplications.businessId))
        .where(eq(loanApplications.id, id));
      if (!row) throw new NotFoundError('application', id);
      const [profileAnswers, dealAnswers, catalog] = await Promise.all([
        readFieldValues(db, 'business', row.businessId),
        readFieldValues(db, 'application', row.id),
        db.select({ key: fieldDefinitions.key, tier: fieldDefinitions.tier }).from(fieldDefinitions).where(eq(fieldDefinitions.status, 'active')),
      ]);
      const answers = { ...profileAnswers, ...dealAnswers };
      return {
        ...row,
        profileAnswers,
        dealAnswers,
        answers,
        grouped: groupAnswers(answers, catalog as { key: string; tier: FieldTier }[]),
        models: toBriefModels(answers),
      };
    },

    /** Creates a draft loan request under an existing business. */
    async create(businessId: string, input: FieldValueWrite = {}) {
      const [business] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.id, businessId));
      if (!business) throw new NotFoundError('business', businessId);
      const id = await db.transaction(async (tx) => {
        const [app] = await tx.insert(loanApplications).values({ businessId }).returning({ id: loanApplications.id });
        await writeFieldValues(tx, 'application', app!.id, input);
        return app!.id;
      });
      return this.get(id);
    },

    /** Updates deal answers on a non-withdrawn loan request. */
    async update(id: string, input: FieldValueWrite) {
      const [row] = await db.select().from(loanApplications).where(eq(loanApplications.id, id));
      if (!row) throw new NotFoundError('application', id);
      if (row.status === 'withdrawn') throw new ConflictError('withdrawn', 'withdrawn loan requests cannot be edited');
      await db.transaction(async (tx) => {
        await tx.update(loanApplications).set({ updatedAt: new Date() }).where(eq(loanApplications.id, id));
        await writeFieldValues(tx, 'application', id, input);
      });
      return this.get(id);
    },

    /** Deletes a draft loan request and its field answers; refuses submitted or withdrawn requests (409). */
    async remove(id: string) {
      const [row] = await db.select().from(loanApplications).where(eq(loanApplications.id, id));
      if (!row) throw new NotFoundError('application', id);
      if (row.status !== 'draft') throw new ConflictError('not_draft', `application is ${row.status}; only drafts can be deleted`);
      await db.transaction(async (tx) => {
        await tx.delete(fieldValues).where(and(eq(fieldValues.ownerType, 'application'), eq(fieldValues.ownerId, id)));
        await tx.delete(loanApplications).where(eq(loanApplications.id, id));
      });
    },

    /** Marks a loan request withdrawn so automated policy updates stop re-checking it. */
    async withdraw(id: string) {
      const [row] = await db.select().from(loanApplications).where(eq(loanApplications.id, id));
      if (!row) throw new NotFoundError('application', id);
      await db
        .update(loanApplications)
        .set({ status: 'withdrawn', withdrawnAt: row.withdrawnAt ?? new Date(), updatedAt: new Date() })
        .where(eq(loanApplications.id, id));
      return this.get(id);
    },
  };
}
export type ApplicationRepo = ReturnType<typeof createApplicationRepo>;
