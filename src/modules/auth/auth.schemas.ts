import { t } from 'elysia'

import { email, name, password, resourceType } from '../../shared/http/fields'

/** POST /auth/register — JSON:API resource for the new user. */
export const registerBody = t.Object({
  data: t.Object({
    type: resourceType,
    attributes: t.Object({ name, email, password }),
  }),
})

/** POST /auth/login — an authentication action, not a resource mutation. */
export const loginBody = t.Object({
  email,
  password: t.String({ minLength: 1 }),
})
