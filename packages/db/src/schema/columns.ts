/** Column helpers shared by several tables. */
import { timestamp } from 'drizzle-orm/pg-core';

/** Set once when the row is inserted. */
export const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

/** Set on insert, and refreshed by Drizzle on every update. */
export const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
