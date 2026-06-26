import { pgEnum, pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

/**
 * User roles. Kept as a Postgres enum so the database itself enforces the
 * allowed values, not just the application layer.
 */
export const userRole = pgEnum("user_role", ["USER", "ADMIN"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  // Stores a hash, never the plaintext password.
  password: varchar("password", { length: 255 }).notNull(),
  role: userRole("role").notNull().default("USER"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// Inferred types so the rest of the app speaks in domain terms, not raw rows.
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
