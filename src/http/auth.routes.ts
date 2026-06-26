import { Elysia } from 'elysia'

import type { AuthService } from '../auth/auth.service'
import { resourceDocument } from '../shared/jsonapi'
import { serializeUser } from '../users/user.serializer'
import { loginBody, registerBody } from './schemas'

/**
 * Authentication routes. Successful responses return the created/authenticated
 * user as a JSON:API resource, with the issued access token in `meta` (it is an
 * authentication artefact, not a stored attribute of the user resource).
 */
export function authRoutes(auth: AuthService) {
  return new Elysia({ prefix: '/auth' })
    .post(
      '/register',
      async ({ body, set }) => {
        const { user, accessToken } = await auth.register(body.data.attributes)
        set.status = 201
        return resourceDocument(serializeUser(user), {
          access_token: accessToken,
        })
      },
      { body: registerBody },
    )
    .post(
      '/login',
      async ({ body }) => {
        const { user, accessToken } = await auth.login(
          body.email,
          body.password,
        )
        return resourceDocument(serializeUser(user), {
          access_token: accessToken,
        })
      },
      { body: loginBody },
    )
}
