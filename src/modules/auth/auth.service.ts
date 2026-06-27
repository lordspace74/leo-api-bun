import { ConflictError, UnauthorizedError } from '../../shared/errors'
import type { UserRepository } from '../users/user.repository'
import type { User } from '../users/user.types'
import type { PasswordHasher } from './password.service'
import type { TokenService } from './token.service'

export interface RegisterInput {
  name: string
  email: string
  password: string
}

export interface AuthResult {
  user: User
  accessToken: string
}

/**
 * Authentication use cases. Public registration always creates a USER — only an
 * existing ADMIN may elevate roles (handled by UserService). Login failures are
 * deliberately indistinguishable (same 401) to avoid leaking which emails exist.
 */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.users.findByEmail(input.email)
    if (existing) {
      throw new ConflictError('Email already in use')
    }

    const password = await this.passwords.hash(input.password)
    const user = await this.users.create({
      name: input.name,
      email: input.email,
      password,
      role: 'USER',
    })

    return this.withToken(user)
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.users.findByEmail(email)
    if (!user) {
      throw new UnauthorizedError('Invalid email or password')
    }

    const valid = await this.passwords.verify(password, user.password)
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password')
    }

    return this.withToken(user)
  }

  private async withToken(user: User): Promise<AuthResult> {
    const accessToken = await this.tokens.sign({
      sub: user.id,
      role: user.role,
    })
    return { user, accessToken }
  }
}
