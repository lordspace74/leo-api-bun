import { t } from 'elysia'

import {
  email,
  name,
  password,
  resourceType,
  role,
} from '../../shared/http/fields'

/** POST /users — admin-only creation, role optional (defaults to USER). */
export const createUserBody = t.Object({
  data: t.Object({
    type: resourceType,
    attributes: t.Object({
      name,
      email,
      password,
      role: t.Optional(role),
    }),
  }),
})

/** GET /users — JSON:API pagination query parameters. */
export const listUsersQuery = t.Object({
  'page[number]': t.Optional(t.String()),
  'page[size]': t.Optional(t.String()),
})

/**
 * PATCH /users/:id — JSON:API requires `type` and `id`; attributes are optional.
 * The `id` must match the URL (enforced in the route as a 409).
 */
export const updateUserBody = t.Object({
  data: t.Object({
    type: resourceType,
    id: t.String({ minLength: 1 }),
    attributes: t.Object({
      name: t.Optional(name),
      email: t.Optional(email),
      password: t.Optional(password),
      role: t.Optional(role),
    }),
  }),
})

export const idParam = t.Object({ id: t.String() })
