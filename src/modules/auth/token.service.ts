import { jwtVerify, SignJWT } from 'jose'

import { UnauthorizedError } from '../../shared/errors'
import type { Role } from '../users/user.types'

/** The authenticated caller, derived from a verified access token. */
export interface Actor {
  sub: string
  role: Role
}

export interface TokenService {
  sign(actor: Actor): Promise<string>
  verify(token: string): Promise<Actor>
}

/**
 * JWT implementation using HS256. The payload carries the user id (`sub`) and
 * role so authorisation decisions never require a database round-trip just to
 * learn who is calling.
 */
export class JoseTokenService implements TokenService {
  private readonly secret: Uint8Array

  constructor(
    secret: string,
    private readonly expiresIn: string = '1h',
  ) {
    this.secret = new TextEncoder().encode(secret)
  }

  sign(actor: Actor): Promise<string> {
    return new SignJWT({ role: actor.role })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(actor.sub)
      .setIssuedAt()
      .setExpirationTime(this.expiresIn)
      .sign(this.secret)
  }

  async verify(token: string): Promise<Actor> {
    try {
      const { payload } = await jwtVerify(token, this.secret)
      return { sub: payload.sub as string, role: payload.role as Role }
    } catch {
      throw new UnauthorizedError('Invalid or expired access token')
    }
  }
}
