/** Businesses and their reusable profile field answers. */
import { groupAnswers, toBriefModels, type FieldTier } from '@lender-match/core';
import { desc, eq, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { businesses, fieldDefinitions, loanApplications } from '../schema';
import { readFieldValues, readFieldValuesForMany, writeFieldValues, type FieldValueWrite } from './field-values';
import { NotFoundError } from './versions/errors';

export function createBusinessRepo(db: Database) {
  return {
    /** Lists businesses with state, industry, and latest loan request summary. */
    async list() {
      const rows = await db.select().from(businesses).orderBy(desc(businesses.createdAt), businesses.name);
      if (!rows.length) return [];
      const ids = rows.map((r) => r.id);
      const [answersById, apps] = await Promise.all([
        readFieldValuesForMany(db, 'business', ids),
        db
          .select()
          .from(loanApplications)
          .where(inArray(loanApplications.businessId, ids))
          .orderBy(desc(loanApplications.createdAt)),
      ]);
      const latestApp = new Map<string, typeof loanApplications.$inferSelect>();
      for (const app of apps) {
        if (!latestApp.has(app.businessId)) latestApp.set(app.businessId, app);
      }
      return rows.map((b) => {
        const answers = answersById.get(b.id) ?? {};
        const latest = latestApp.get(b.id);
        return {
          ...b,
          state: typeof answers['business.state'] === 'string' ? answers['business.state'] : null,
          industry: typeof answers['business.industry'] === 'string' ? answers['business.industry'] : null,
          latestApplication: latest
            ? { id: latest.id, status: latest.status, submittedAt: latest.submittedAt, createdAt: latest.createdAt }
            : null,
        };
      });
    },

    /** Returns one business with grouped profile answers, typed brief models, and its loan requests. */
    async get(id: string) {
      const [row] = await db.select().from(businesses).where(eq(businesses.id, id));
      if (!row) throw new NotFoundError('business', id);
      const [answers, catalog, applications] = await Promise.all([
        readFieldValues(db, 'business', id),
        db
          .select({ key: fieldDefinitions.key, tier: fieldDefinitions.tier })
          .from(fieldDefinitions)
          .where(eq(fieldDefinitions.status, 'active')),
        db.select().from(loanApplications).where(eq(loanApplications.businessId, id)).orderBy(desc(loanApplications.createdAt)),
      ]);
      const typedCatalog = catalog as { key: string; tier: FieldTier }[];
      return {
        ...row,
        answers,
        grouped: groupAnswers(answers, typedCatalog),
        models: toBriefModels(answers),
        applications,
      };
    },

    /** Creates a business and saves its initial profile answers. */
    async create(input: { name: string; answers?: Record<string, unknown>; source?: FieldValueWrite['source'] }) {
      const id = await db.transaction(async (tx) => {
        const [row] = await tx.insert(businesses).values({ name: input.name }).returning({ id: businesses.id });
        await writeFieldValues(tx, 'business', row!.id, { set: input.answers, source: input.source });
        return row!.id;
      });
      return this.get(id);
    },

    /** Updates a business name and/or profile answers. */
    async update(id: string, input: { name?: string } & FieldValueWrite) {
      const [existing] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.id, id));
      if (!existing) throw new NotFoundError('business', id);
      await db.transaction(async (tx) => {
        await tx
          .update(businesses)
          .set({ ...(input.name !== undefined ? { name: input.name } : {}), updatedAt: new Date() })
          .where(eq(businesses.id, id));
        await writeFieldValues(tx, 'business', id, input);
      });
      return this.get(id);
    },
  };
}
export type BusinessRepo = ReturnType<typeof createBusinessRepo>;
