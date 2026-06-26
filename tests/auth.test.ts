import { beforeEach, describe, expect, it } from 'bun:test'

import { api, resetUsers, seedUser, userResource } from './helpers'

describe('POST /auth/register', () => {
  beforeEach(resetUsers)

  it('creates a USER and returns a token (201)', async () => {
    const res = await api('POST', '/v1/auth/register', {
      body: userResource({
        name: 'John Doe',
        email: 'john@example.com',
        password: 'password123',
      }),
    })

    expect(res.status).toBe(201)
    expect(res.body.data.type).toBe('users')
    expect(res.body.data.attributes.email).toBe('john@example.com')
    expect(res.body.data.attributes.role).toBe('USER')
    expect(res.body.data.attributes).not.toHaveProperty('password')
    expect(typeof res.body.meta.access_token).toBe('string')
  })

  it('rejects a duplicate email (409)', async () => {
    await seedUser({ email: 'taken@example.com' })

    const res = await api('POST', '/v1/auth/register', {
      body: userResource({
        name: 'Someone',
        email: 'taken@example.com',
        password: 'password123',
      }),
    })

    expect(res.status).toBe(409)
    expect(res.body.errors[0].code).toBe('CONFLICT')
  })

  it('rejects invalid input (422)', async () => {
    const res = await api('POST', '/v1/auth/register', {
      body: userResource({
        name: '',
        email: 'not-an-email',
        password: 'short',
      }),
    })

    expect(res.status).toBe(422)
    expect(res.body.errors.length).toBeGreaterThan(0)
  })
})

describe('POST /auth/login', () => {
  beforeEach(resetUsers)

  it('returns a token for valid credentials (200)', async () => {
    const { password } = await seedUser({ email: 'login@example.com' })

    const res = await api('POST', '/v1/auth/login', {
      body: { email: 'login@example.com', password },
    })

    expect(res.status).toBe(200)
    expect(typeof res.body.meta.access_token).toBe('string')
  })

  it('rejects a wrong password (401)', async () => {
    await seedUser({ email: 'login@example.com' })

    const res = await api('POST', '/v1/auth/login', {
      body: { email: 'login@example.com', password: 'wrongpassword' },
    })

    expect(res.status).toBe(401)
  })

  it('rejects an unknown email (401)', async () => {
    const res = await api('POST', '/v1/auth/login', {
      body: { email: 'nobody@example.com', password: 'password123' },
    })

    expect(res.status).toBe(401)
  })
})
