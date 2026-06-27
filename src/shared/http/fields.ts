import { t } from 'elysia'

/**
 * Reusable validation primitives shared by feature schemas. Keeping them here
 * avoids duplicating the same constraints across modules.
 */

// Elysia's validator does not enforce string `format`, so use an explicit pattern.
export const email = t.String({
  pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$',
  error: 'email must be a valid email address',
})

export const password = t.String({
  minLength: 8,
  error: 'password must be at least 8 characters',
})

export const name = t.String({ minLength: 1, error: 'name is required' })

export const role = t.Union([t.Literal('USER'), t.Literal('ADMIN')])

// `type`/`id` mismatches are a JSON:API 409 (handled in routes), so the schema
// accepts any string here rather than rejecting with a 422.
export const resourceType = t.String({ minLength: 1 })
