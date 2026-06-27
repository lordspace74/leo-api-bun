import { API_PREFIX, type ResourceObject } from '../../shared/jsonapi'
import type { User } from './user.types'

export interface UserAttributes {
  name: string
  email: string
  role: 'USER' | 'ADMIN'
  createdAt: string
  updatedAt: string
}

/**
 * Maps a persisted user onto a JSON:API resource object. Crucially, the password
 * hash is never exposed — only safe attributes leave the boundary.
 */
export function serializeUser(user: User): ResourceObject<UserAttributes> {
  return {
    type: 'users',
    id: user.id,
    attributes: {
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    },
    links: { self: `${API_PREFIX}/users/${user.id}` },
  }
}
