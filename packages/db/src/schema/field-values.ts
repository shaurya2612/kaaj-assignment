/** Registry-driven field answers owned by a business profile or a loan application. */
import { index, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { fieldValueOwnerEnum, fieldValueSourceEnum } from './enums';
import { fieldDefinitions } from './fields';

export const fieldValues = pgTable(
  'field_values',
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerType: fieldValueOwnerEnum().notNull(),
    ownerId: uuid().notNull(),
    fieldKey: text()
      .notNull()
      .references(() => fieldDefinitions.key, { onDelete: 'restrict', onUpdate: 'cascade' }),
    value: jsonb().notNull(),
    source: fieldValueSourceEnum().notNull().default('applicant'),
    answeredAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('field_values_owner_field_unique').on(t.ownerType, t.ownerId, t.fieldKey),
    index('field_values_owner_idx').on(t.ownerType, t.ownerId),
  ],
);
