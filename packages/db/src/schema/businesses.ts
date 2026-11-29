/** Businesses managed by an operator; each holds reusable profile answers across requests (D-030). */
import { pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, updatedAt } from './columns';

export const businesses = pgTable('businesses', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
