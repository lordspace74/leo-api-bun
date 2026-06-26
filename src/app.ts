import { sql } from 'drizzle-orm'
import { Elysia } from 'elysia'

import type { Container } from './container'
import { db } from './db'
import { authRoutes } from './http/auth.routes'
import { errorHandler } from './http/error-handler'
import { userRoutes } from './http/user.routes'
import { JSON_API_MEDIA_TYPE } from './shared/jsonapi'

/**
 * Assembles the HTTP application from a dependency container. Kept separate from
 * the process entrypoint so tests can build an app and drive it via
 * `app.handle(request)` without binding to a port.
 */
export function createApp(container: Container) {
  return (
    new Elysia()
      .use(errorHandler)
      // Every successful response is a JSON:API document.
      .onAfterHandle({ as: 'global' }, ({ set }) => {
        set.headers['content-type'] = JSON_API_MEDIA_TYPE
      })
      .get('/health', async () => {
        await db.execute(sql`select 1`)
        return { status: 'ok', database: 'connected' }
      })
      .use(authRoutes(container.authService))
      .use(userRoutes(container.userService, container.tokenService))
  )
}

export type App = ReturnType<typeof createApp>
