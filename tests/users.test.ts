import { beforeEach, describe, expect, it } from 'bun:test'

import { api, resetUsers, seedUser, userResource } from './helpers'

const MISSING_ID = '00000000-0000-0000-0000-000000000000'

describe('Users — authentication', () => {
  beforeEach(resetUsers)

  it('rejects unauthenticated requests (401)', async () => {
    const { user } = await seedUser({ email: 'user@example.com' })
    const res = await api('GET', `/v1/users/${user.id}`)
    expect(res.status).toBe(401)
  })

  it('rejects an invalid token (401)', async () => {
    const res = await api('GET', `/v1/users/${MISSING_ID}`, {
      token: 'not-a-real-token',
    })
    expect(res.status).toBe(401)
  })
})

describe('Users — USER role', () => {
  beforeEach(resetUsers)

  it('can view their own details (200)', async () => {
    const { user, token } = await seedUser({ email: 'self@example.com' })
    const res = await api('GET', `/v1/users/${user.id}`, { token })

    expect(res.status).toBe(200)
    expect(res.body.data.id).toBe(user.id)
  })

  it('cannot view another user (403)', async () => {
    const { token } = await seedUser({ email: 'a@example.com' })
    const other = await seedUser({ email: 'b@example.com' })

    const res = await api('GET', `/v1/users/${other.user.id}`, { token })
    expect(res.status).toBe(403)
  })

  it('gets 403 (not 404) when probing a non-existent user', async () => {
    const { token } = await seedUser({ email: 'a@example.com' })
    const res = await api('GET', `/v1/users/${MISSING_ID}`, { token })
    expect(res.status).toBe(403)
  })

  it('can update their own details (200)', async () => {
    const { user, token } = await seedUser({ email: 'self@example.com' })
    const res = await api('PATCH', `/v1/users/${user.id}`, {
      token,
      body: userResource({ name: 'Renamed' }, user.id),
    })

    expect(res.status).toBe(200)
    expect(res.body.data.attributes.name).toBe('Renamed')
  })

  it('cannot change their own role (403)', async () => {
    const { user, token } = await seedUser({ email: 'self@example.com' })
    const res = await api('PATCH', `/v1/users/${user.id}`, {
      token,
      body: userResource({ role: 'ADMIN' }, user.id),
    })

    expect(res.status).toBe(403)
  })

  it('cannot update another user (403)', async () => {
    const { token } = await seedUser({ email: 'a@example.com' })
    const other = await seedUser({ email: 'b@example.com' })

    const res = await api('PATCH', `/v1/users/${other.user.id}`, {
      token,
      body: userResource({ name: 'Hacked' }, other.user.id),
    })

    expect(res.status).toBe(403)
  })

  it('cannot list users (403)', async () => {
    const { token } = await seedUser({ email: 'a@example.com' })
    const res = await api('GET', '/v1/users', { token })
    expect(res.status).toBe(403)
  })

  it('cannot delete anyone (403)', async () => {
    const { token } = await seedUser({ email: 'a@example.com' })
    const other = await seedUser({ email: 'b@example.com' })

    const res = await api('DELETE', `/v1/users/${other.user.id}`, { token })
    expect(res.status).toBe(403)
  })
})

describe('Users — ADMIN role', () => {
  beforeEach(resetUsers)

  it('can list users (200)', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    await seedUser({ email: 'u1@example.com' })

    const res = await api('GET', '/v1/users', { token })
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.data)).toBe(true)
    expect(res.body.data.length).toBe(2)
  })

  it('can view any user (200)', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const target = await seedUser({ email: 'u1@example.com' })

    const res = await api('GET', `/v1/users/${target.user.id}`, { token })
    expect(res.status).toBe(200)
    expect(res.body.data.id).toBe(target.user.id)
  })

  it('gets 404 when viewing a non-existent user', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const res = await api('GET', `/v1/users/${MISSING_ID}`, { token })
    expect(res.status).toBe(404)
  })

  it('can update another user’s details and role (200)', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const target = await seedUser({ email: 'u1@example.com' })

    const res = await api('PATCH', `/v1/users/${target.user.id}`, {
      token,
      body: userResource({ name: 'Promoted', role: 'ADMIN' }, target.user.id),
    })

    expect(res.status).toBe(200)
    expect(res.body.data.attributes.name).toBe('Promoted')
    expect(res.body.data.attributes.role).toBe('ADMIN')
  })

  it('gets 404 when updating a non-existent user', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const res = await api('PATCH', `/v1/users/${MISSING_ID}`, {
      token,
      body: userResource({ name: 'Ghost' }, MISSING_ID),
    })

    expect(res.status).toBe(404)
  })

  it('can delete another user (204)', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const target = await seedUser({ email: 'u1@example.com' })

    const res = await api('DELETE', `/v1/users/${target.user.id}`, { token })
    expect(res.status).toBe(204)

    const check = await api('GET', `/v1/users/${target.user.id}`, { token })
    expect(check.status).toBe(404)
  })

  it('gets 404 when deleting a non-existent user', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const res = await api('DELETE', `/v1/users/${MISSING_ID}`, { token })
    expect(res.status).toBe(404)
  })

  it('cannot delete themselves (403)', async () => {
    const { user, token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const res = await api('DELETE', `/v1/users/${user.id}`, { token })
    expect(res.status).toBe(403)
  })
})
