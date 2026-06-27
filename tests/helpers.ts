import { sql } from 'drizzle-orm'

import { createApp } from '../src/app'
import { createContainer } from '../src/container'
import { db } from '../src/db'
import type { Role, User } from '../src/modules/users/user.types'

export const container = createContainer()
export const app = createApp(container)

/** Wipe the users table so each test starts from a known state. */
export async function resetUsers(): Promise<void> {
  await db.execute(sql`truncate table users restart identity cascade`)
}

export interface SeededUser {
  user: User
  token: string
  password: string
}

/** Insert a user with a chosen role and return a signed token for them. */
export async function seedUser(options: {
  email: string
  role?: Role
  name?: string
  password?: string
}): Promise<SeededUser> {
  const password = options.password ?? 'password123'
  const hash = await container.passwordHasher.hash(password)
  const user = await container.userRepository.create({
    name: options.name ?? 'Test User',
    email: options.email,
    password: hash,
    role: options.role ?? 'USER',
  })
  const token = await container.tokenService.sign({
    sub: user.id,
    role: user.role,
  })
  return { user, token, password }
}

export interface ApiResponse {
  status: number
  headers: Headers
  // biome-ignore lint/suspicious/noExplicitAny: test bodies are dynamic JSON.
  body: any
}

export interface ApiOptions {
  token?: string
  body?: unknown
  headers?: Record<string, string>
}

/** Drive the app in-process via `app.handle`, no network involved. */
export async function api(
  method: string,
  path: string,
  options: ApiOptions = {},
): Promise<ApiResponse> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...options.headers,
  }
  if (options.token) {
    headers.authorization = `Bearer ${options.token}`
  }

  const response = await app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    }),
  )

  const text = await response.text()
  return {
    status: response.status,
    headers: response.headers,
    body: text ? JSON.parse(text) : null,
  }
}

/** JSON:API resource body for registering/updating a user. */
export function userResource(attributes: Record<string, unknown>, id?: string) {
  const data: {
    type: string
    id?: string
    attributes: Record<string, unknown>
  } = { type: 'users', attributes }
  if (id !== undefined) {
    data.id = id
  }
  return { data }
}
