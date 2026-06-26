import { AuthService } from './auth/auth.service'
import type { PasswordHasher } from './auth/password.service'
import { BunPasswordHasher } from './auth/password.service'
import type { TokenService } from './auth/token.service'
import { JoseTokenService } from './auth/token.service'
import { env } from './config/env'
import { db } from './db'
import type { UserRepository } from './users/user.repository'
import { DrizzleUserRepository } from './users/user.repository'
import { UserService } from './users/user.service'

/**
 * Composition root: the one place where concrete implementations are wired to
 * their abstractions. Everything downstream depends only on interfaces, so this
 * is also the seam used by tests to assemble the same graph.
 */
export interface Container {
  userRepository: UserRepository
  passwordHasher: PasswordHasher
  tokenService: TokenService
  userService: UserService
  authService: AuthService
}

export function createContainer(): Container {
  const userRepository = new DrizzleUserRepository(db)
  const passwordHasher = new BunPasswordHasher()
  const tokenService = new JoseTokenService(env.jwtSecret, env.jwtExpiresIn)

  const userService = new UserService(userRepository, passwordHasher)
  const authService = new AuthService(
    userRepository,
    passwordHasher,
    tokenService,
  )

  return {
    userRepository,
    passwordHasher,
    tokenService,
    userService,
    authService,
  }
}
