import { cors } from '@elysiajs/cors'
import { sql } from 'drizzle-orm'
import { Elysia } from 'elysia'

import type { Container } from './container'
import { db } from './db'
import { authRoutes } from './modules/auth/auth.routes'
import { userRoutes } from './modules/users/user.routes'
import { contentNegotiation } from './shared/http/content-negotiation'
import { errorHandler } from './shared/http/error-handler'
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
      .use(cors())
      .use(contentNegotiation)
      // Every successful API response is a JSON:API document. /health is an
      // operational endpoint and keeps the default JSON content type.
      .onAfterHandle({ as: 'global' }, ({ set, path }) => {
        if (path !== '/health') {
          set.headers['content-type'] = JSON_API_MEDIA_TYPE
        }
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
