/** Loan requests belonging to a business. */
import { sql } from 'drizzle-orm';
import { check, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { businesses } from './businesses';
import { createdAt, updatedAt } from './columns';
import { applicationStatusEnum } from './enums';

export const loanApplications = pgTable(
  'loan_applications',
  {
    id: uuid().primaryKey().defaultRandom(),
    businessId: uuid()
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    status: applicationStatusEnum().notNull().default('draft'),
    submittedAt: timestamp({ withTimezone: true }),
    withdrawnAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('loan_applications_business_id_idx').on(t.businessId),
    check('loan_applications_submitted_at', sql`(${t.status} <> 'submitted') OR (${t.submittedAt} IS NOT NULL)`),
    check('loan_applications_withdrawn_at', sql`(${t.status} = 'withdrawn') = (${t.withdrawnAt} IS NOT NULL)`),
  ],
);
