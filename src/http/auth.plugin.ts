import { Elysia } from 'elysia'
import type { Actor, TokenService } from '../auth/token.service'
import { UnauthorizedError } from '../shared/errors'

/**
 * Resolves the current `actor` from the `Authorization: Bearer <token>` header
 * and exposes it (possibly null) to every route. Resolution never throws on a
 * missing/invalid token — public routes simply ignore it — so routes opt in to
 * protection via `requireActor`.
 */
export function authPlugin(tokens: TokenService) {
  return new Elysia({ name: 'auth-plugin' }).derive(
    { as: 'scoped' },
    async ({ headers }): Promise<{ actor: Actor | null }> => {
      const header = headers.authorization
      if (!header?.startsWith('Bearer ')) {
        return { actor: null }
      }

      try {
        const actor = await tokens.verify(header.slice('Bearer '.length))
        return { actor }
      } catch {
        return { actor: null }
      }
    },
  )
}

/** Guard used inside protected handlers; throws 401 when unauthenticated. */
export function requireActor(actor: Actor | null): Actor {
  if (!actor) {
    throw new UnauthorizedError('Authentication required')
  }
  return actor
}
