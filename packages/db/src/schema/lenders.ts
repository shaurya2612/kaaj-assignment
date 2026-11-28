import { pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns';

export const lenders = pgTable('lenders', {
  id: uuid().primaryKey().defaultRandom(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  website: text(),
  notes: text(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
