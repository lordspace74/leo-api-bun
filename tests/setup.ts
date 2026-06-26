import { migrate } from 'drizzle-orm/node-postgres/migrator'

import { db } from '../src/db'

// `bun test` sets NODE_ENV=test, so .env.test is loaded and `db` points at the
// dedicated test database. Bring its schema up to date before the suite runs.
await migrate(db, { migrationsFolder: './drizzle' })
