/**
 * Creates (or promotes) an ADMIN user. Registration only ever yields a USER, so
 * this is the supported way to bootstrap the first administrator.
 *
 * Usage:
 *   bun run create-admin <email> <password> [name]
 *
 * Or via environment variables:
 *   ADMIN_EMAIL=… ADMIN_PASSWORD=… ADMIN_NAME=… bun run create-admin
 *
 * If a user with the email already exists they are promoted to ADMIN.
 */

import { db, pool } from '../db'
import { BunPasswordHasher } from '../modules/auth/password.service'
import { DrizzleUserRepository } from '../modules/users/user.repository'

async function main(): Promise<void> {
  const [, , emailArg, passwordArg, ...nameParts] = process.argv

  const email = emailArg ?? process.env.ADMIN_EMAIL
  const password = passwordArg ?? process.env.ADMIN_PASSWORD
  const name = nameParts.join(' ') || process.env.ADMIN_NAME || 'Administrator'

  if (!email || !password) {
    throw new Error(
      'Provide an email and password: bun run create-admin <email> <password> [name]',
    )
  }
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters')
  }

  const users = new DrizzleUserRepository(db)
  const hasher = new BunPasswordHasher()

  const existing = await users.findByEmail(email)
  if (existing) {
    await users.update(existing.id, { role: 'ADMIN' })
    console.log(`Promoted existing user ${email} to ADMIN (${existing.id})`)
    return
  }

  const hashed = await hasher.hash(password)
  const admin = await users.create({
    name,
    email,
    password: hashed,
    role: 'ADMIN',
  })
  console.log(`Created ADMIN ${email} (${admin.id})`)
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => pool.end())
