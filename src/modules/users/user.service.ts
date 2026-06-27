import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors'
import type { PasswordHasher } from '../auth/password.service'
import type { Actor } from '../auth/token.service'
import type { UserRepository } from './user.repository'
import type { UpdateUserData, User } from './user.types'

/** Attributes a caller may submit when creating a user (admin only). */
export interface CreateUserInput {
  name: string
  email: string
  password: string
  role?: 'USER' | 'ADMIN'
}

/** Attributes a caller may submit when updating a user. */
export interface UpdateUserInput {
  name?: string
  email?: string
  password?: string
  role?: 'USER' | 'ADMIN'
}

/** Requested page (1-based) and size, already clamped by the caller. */
export interface Pagination {
  number: number
  size: number
}

export interface PaginatedUsers {
  users: User[]
  total: number
  page: Pagination
}

/**
 * User business logic and authorisation. Every method takes the acting `Actor`
 * and enforces the rules from the spec:
 *
 *  - USER may view/update only themselves, and may never change their own role.
 *  - ADMIN may list, view, update (incl. role) and delete any user.
 *  - Nobody may delete themselves.
 *
 * Authorisation is checked before existence so a USER probing other ids always
 * gets 403 (not 404), avoiding leaking which ids exist.
 */
export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
  ) {}

  async list(actor: Actor, page: Pagination): Promise<PaginatedUsers> {
    this.assertAdmin(actor)
    const [users, total] = await Promise.all([
      this.users.findMany({
        limit: page.size,
        offset: (page.number - 1) * page.size,
      }),
      this.users.count(),
    ])
    return { users, total, page }
  }

  async create(actor: Actor, input: CreateUserInput): Promise<User> {
    this.assertAdmin(actor)
    await this.assertEmailAvailable(input.email)

    const password = await this.passwords.hash(input.password)
    return this.users.create({
      name: input.name,
      email: input.email,
      password,
      role: input.role ?? 'USER',
    })
  }

  async getById(actor: Actor, id: string): Promise<User> {
    if (!this.isAdmin(actor) && actor.sub !== id) {
      throw new ForbiddenError('You may only view your own user')
    }
    return this.getExistingOrThrow(id)
  }

  async update(
    actor: Actor,
    id: string,
    input: UpdateUserInput,
  ): Promise<User> {
    const isSelf = actor.sub === id

    if (!this.isAdmin(actor) && !isSelf) {
      throw new ForbiddenError('You may only update your own user')
    }
    if (!this.isAdmin(actor) && input.role !== undefined) {
      throw new ForbiddenError('Only an admin may change a role')
    }

    // Ensure the target exists (admins acting on others get 404 if it doesn't).
    await this.getExistingOrThrow(id)

    if (input.email !== undefined) {
      await this.assertEmailAvailable(input.email, id)
    }

    const data: UpdateUserData = {
      name: input.name,
      email: input.email,
      role: input.role,
    }
    if (input.password !== undefined) {
      data.password = await this.passwords.hash(input.password)
    }

    const updated = await this.users.update(id, data)
    if (!updated) {
      throw new NotFoundError(`User ${id} not found`)
    }
    return updated
  }

  async delete(actor: Actor, id: string): Promise<void> {
    this.assertAdmin(actor)
    if (actor.sub === id) {
      throw new ForbiddenError('You cannot delete yourself')
    }
    await this.getExistingOrThrow(id)
    await this.users.delete(id)
  }

  private isAdmin(actor: Actor): boolean {
    return actor.role === 'ADMIN'
  }

  private assertAdmin(actor: Actor): void {
    if (!this.isAdmin(actor)) {
      throw new ForbiddenError('Admin privileges required')
    }
  }

  private async getExistingOrThrow(id: string): Promise<User> {
    const user = await this.users.findById(id)
    if (!user) {
      throw new NotFoundError(`User ${id} not found`)
    }
    return user
  }

  private async assertEmailAvailable(
    email: string,
    selfId?: string,
  ): Promise<void> {
    const existing = await this.users.findByEmail(email)
    if (existing && existing.id !== selfId) {
      throw new ConflictError('Email already in use')
    }
  }
}
