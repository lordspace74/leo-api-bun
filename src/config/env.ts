/**
 * Centralised, validated environment access.
 *
 * Reading process.env directly throughout the codebase makes it easy to typo a
 * key or forget that a value is missing until runtime. We validate once, here,
 * and fail fast with a clear message if something required is absent.
 */

function required(key: string): string {
  const value = process.env[key]
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
  return value
}

export const env = {
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
} as const
