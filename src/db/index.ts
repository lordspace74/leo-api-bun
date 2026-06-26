import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { env } from "../config/env";
import * as schema from "./schema";

/**
 * A single shared connection pool for the process. Drizzle wraps the pool and
 * exposes the type-safe query builder backed by our schema.
 */
const pool = new Pool({ connectionString: env.databaseUrl });

export const db = drizzle(pool, { schema });

export type Database = typeof db;
export { pool, schema };
