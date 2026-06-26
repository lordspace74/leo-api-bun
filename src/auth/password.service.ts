/**
 * Password hashing abstraction. Depending on an interface rather than a concrete
 * implementation lets services be unit tested with a fake and lets us swap the
 * algorithm without touching call sites (Dependency Inversion).
 */
export interface PasswordHasher {
  hash(plain: string): Promise<string>
  verify(plain: string, hash: string): Promise<boolean>
}

/**
 * Bun ships a native password API backed by argon2id (and bcrypt). We never
 * store or log the plaintext password — only the resulting hash.
 */
export class BunPasswordHasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return Bun.password.hash(plain)
  }

  verify(plain: string, hash: string): Promise<boolean> {
    return Bun.password.verify(plain, hash)
  }
}
