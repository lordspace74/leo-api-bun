import type { User } from '../../db/schema'

export type Role = 'USER' | 'ADMIN'

/** Re-exported so the rest of the app imports the domain entity from one place. */
export type { User }

/** Data required to persist a new user. `password` is already hashed. */
export interface CreateUserData {
  name: string
  email: string
  password: string
  role?: Role
}

/** Partial update. Any provided `password` is already hashed. */
export interface UpdateUserData {
  name?: string
  email?: string
  password?: string
  role?: Role
}
