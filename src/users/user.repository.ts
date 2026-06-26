import { eq } from 'drizzle-orm'

import type { Database } from '../db'
import { users } from '../db/schema'
import type { CreateUserData, UpdateUserData, User } from './user.types'

/**
 * Persistence boundary for users. Services depend on this interface, not on
 * Drizzle, so the storage engine can change (or be faked in tests) without
 * rippling through the business logic.
 */
export interface UserRepository {
  findAll(): Promise<User[]>
  findById(id: string): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
  create(data: CreateUserData): Promise<User>
  update(id: string, data: UpdateUserData): Promise<User | null>
  delete(id: string): Promise<boolean>
}

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: Database) {}

  async findAll(): Promise<User[]> {
    return this.db.select().from(users)
  }

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id))
    return row ?? null
  }

  async findByEmail(email: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email))
    return row ?? null
  }

  async create(data: CreateUserData): Promise<User> {
    const [row] = await this.db.insert(users).values(data).returning()
    if (!row) {
      throw new Error('Failed to create user')
    }
    return row
  }

  async update(id: string, data: UpdateUserData): Promise<User | null> {
    const [row] = await this.db
      .update(users)
      .set(data)
      .where(eq(users.id, id))
      .returning()
    return row ?? null
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(users)
      .where(eq(users.id, id))
      .returning({ id: users.id })
    return rows.length > 0
  }
}
