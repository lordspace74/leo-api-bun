import { t } from 'elysia'

// Basic email shape. Elysia's validator does not enforce string `format`, so we
// use an explicit pattern instead.
const email = t.String({
  pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$',
  error: 'email must be a valid email address',
})
const password = t.String({
  minLength: 8,
  error: 'password must be at least 8 characters',
})
const name = t.String({ minLength: 1, error: 'name is required' })
const role = t.Union([t.Literal('USER'), t.Literal('ADMIN')])

// `type`/`id` mismatches are a JSON:API 409 (handled in routes), so the schema
// accepts any string here rather than rejecting with a 422.
const resourceType = t.String({ minLength: 1 })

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
