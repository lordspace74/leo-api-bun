import { Elysia } from 'elysia'
import { authOperations } from '../../shared/http/openapi'
import { assertResourceType } from '../../shared/http/resource'
import { API_PREFIX, resourceDocument } from '../../shared/jsonapi'
import { serializeUser } from '../users/user.serializer'
import { loginBody, registerBody } from './auth.schemas'
import type { AuthService } from './auth.service'

/**
 * Authentication routes. Successful responses return the created/authenticated
 * user as a JSON:API resource, with the issued access token in `meta` (it is an
 * authentication artefact, not a stored attribute of the user resource).
 */
export function authRoutes(auth: AuthService) {
  return new Elysia({ prefix: `${API_PREFIX}/auth` })
    .post(
      '/register',
      async ({ body, set }) => {
        assertResourceType(body.data.type, 'users')
        const { user, accessToken } = await auth.register(body.data.attributes)
        set.status = 201
        set.headers.location = `${API_PREFIX}/users/${user.id}`
        return resourceDocument(serializeUser(user), {
          meta: { access_token: accessToken },
        })
      },
      { body: registerBody, parse: 'json', detail: authOperations.register },
    )
    .post(
      '/login',
      async ({ body }) => {
        const { user, accessToken } = await auth.login(
          body.email,
          body.password,
        )
        return resourceDocument(serializeUser(user), {
          meta: { access_token: accessToken },
        })
      },
      { body: loginBody, parse: 'json', detail: authOperations.login },
    )
}
