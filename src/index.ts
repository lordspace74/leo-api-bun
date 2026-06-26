import { Elysia } from "elysia";
import { sql } from "drizzle-orm";

import { env } from "./config/env";
import { db } from "./db";

const app = new Elysia()
  .get("/", () => ({ status: "ok", service: "leo-api-bun" }))
  // Liveness + DB connectivity check.
  .get("/health", async () => {
    await db.execute(sql`select 1`);
    return { status: "ok", database: "connected" };
  })
  .listen(env.port);

console.log(
  `🦊 leo-api-bun running at http://${app.server?.hostname}:${app.server?.port}`,
);

export { app };
