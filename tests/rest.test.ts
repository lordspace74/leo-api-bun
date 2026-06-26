import { beforeEach, describe, expect, it } from 'bun:test'

import { JSON_API_MEDIA_TYPE } from '../src/shared/jsonapi'
import { api, resetUsers, seedUser, userResource } from './helpers'

const MISSING_ID = '00000000-0000-0000-0000-000000000000'

describe('Content negotiation', () => {
  beforeEach(resetUsers)

  it('accepts the JSON:API media type on request bodies', async () => {
    const res = await api('POST', '/v1/auth/register', {
      headers: { 'content-type': JSON_API_MEDIA_TYPE },
      body: userResource({
        name: 'Jane',
        email: 'jane@example.com',
        password: 'password123',
      }),
    })
    expect(res.status).toBe(201)
  })

  it('responds with the JSON:API media type', async () => {
    const { user, token } = await seedUser({ email: 'a@example.com' })
    const res = await api('GET', `/v1/users/${user.id}`, { token })
    expect(res.headers.get('content-type')).toContain(JSON_API_MEDIA_TYPE)
  })

  it('rejects an unsupported Content-Type (415)', async () => {
    const res = await api('POST', '/v1/auth/login', {
      headers: { 'content-type': 'text/plain' },
      body: { email: 'a@example.com', password: 'password123' },
    })
    expect(res.status).toBe(415)
  })

  it('rejects an unacceptable Accept header (406)', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const res = await api('GET', '/v1/users', {
      token,
      headers: { accept: 'text/html' },
    })
    expect(res.status).toBe(406)
  })
})

describe('Resource creation conventions', () => {
  beforeEach(resetUsers)

  it('returns a Location header on register (201)', async () => {
    const res = await api('POST', '/v1/auth/register', {
      body: userResource({
        name: 'Loc',
        email: 'loc@example.com',
        password: 'password123',
      }),
    })
    expect(res.status).toBe(201)
    expect(res.headers.get('location')).toBe(`/v1/users/${res.body.data.id}`)
  })

  it('lets an ADMIN create a user via POST /users (201 + Location)', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const res = await api('POST', '/v1/users', {
      token,
      body: userResource({
        name: 'Created',
        email: 'created@example.com',
        password: 'password123',
        role: 'ADMIN',
      }),
    })
    expect(res.status).toBe(201)
    expect(res.headers.get('location')).toBe(`/v1/users/${res.body.data.id}`)
    expect(res.body.data.attributes.role).toBe('ADMIN')
  })

  it('forbids a USER from creating via POST /users (403)', async () => {
    const { token } = await seedUser({ email: 'user@example.com' })
    const res = await api('POST', '/v1/users', {
      token,
      body: userResource({
        name: 'Nope',
        email: 'nope@example.com',
        password: 'password123',
      }),
    })
    expect(res.status).toBe(403)
  })
})

describe('Pagination', () => {
  beforeEach(resetUsers)

  it('paginates GET /users with meta and links', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    await seedUser({ email: 'u1@example.com' })
    await seedUser({ email: 'u2@example.com' })

    const res = await api('GET', '/v1/users?page[number]=1&page[size]=2', {
      token,
    })

    expect(res.status).toBe(200)
    expect(res.body.data.length).toBe(2)
    expect(res.body.meta.page.total).toBe(3)
    expect(res.body.meta.page.totalPages).toBe(2)
    expect(res.body.links.next).toContain('page[number]=2')
    expect(res.body.links.prev).toBeNull()
  })
})

describe('Conditional requests', () => {
  beforeEach(resetUsers)

  it('returns 304 when If-None-Match matches', async () => {
    const { user, token } = await seedUser({ email: 'a@example.com' })
    const first = await api('GET', `/v1/users/${user.id}`, { token })
    const etag = first.headers.get('etag')

    const second = await api('GET', `/v1/users/${user.id}`, {
      token,
      headers: { 'if-none-match': etag as string },
    })
    expect(second.status).toBe(304)
  })

  it('returns 412 when If-Match does not match', async () => {
    const { user, token } = await seedUser({ email: 'a@example.com' })
    const res = await api('PATCH', `/v1/users/${user.id}`, {
      token,
      headers: { 'if-match': 'W/"stale"' },
      body: userResource({ name: 'New' }, user.id),
    })
    expect(res.status).toBe(412)
  })

  it('succeeds when If-Match is current', async () => {
    const { user, token } = await seedUser({ email: 'a@example.com' })
    const fetched = await api('GET', `/v1/users/${user.id}`, { token })
    const etag = fetched.headers.get('etag')

    const res = await api('PATCH', `/v1/users/${user.id}`, {
      token,
      headers: { 'if-match': etag as string },
      body: userResource({ name: 'New' }, user.id),
    })
    expect(res.status).toBe(200)
    expect(res.body.data.attributes.name).toBe('New')
  })
})

describe('JSON:API conformance', () => {
  beforeEach(resetUsers)

  it('rejects a PATCH whose id does not match the URL (409)', async () => {
    const { user, token } = await seedUser({ email: 'a@example.com' })
    const res = await api('PATCH', `/v1/users/${user.id}`, {
      token,
      body: userResource({ name: 'New' }, MISSING_ID),
    })
    expect(res.status).toBe(409)
  })

  it('rejects a wrong resource type on create (409)', async () => {
    const res = await api('POST', '/v1/auth/register', {
      body: {
        data: {
          type: 'admins',
          attributes: {
            name: 'Bad',
            email: 'bad@example.com',
            password: 'password123',
          },
        },
      },
    })
    expect(res.status).toBe(409)
  })

  it('rejects an unsupported query family with 400', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })

    for (const query of ['include=x', 'sort=name', 'fields[users]=name']) {
      const res = await api('GET', `/v1/users?${query}`, { token })
      expect(res.status).toBe(400)
    }
  })
})

describe('HTTP method handling', () => {
  beforeEach(resetUsers)

  it('returns 405 with an Allow header for an unsupported method', async () => {
    const { user, token } = await seedUser({ email: 'a@example.com' })
    const res = await api('PUT', `/v1/users/${user.id}`, { token })

    expect(res.status).toBe(405)
    expect(res.headers.get('allow')).toBe('GET, PATCH, DELETE')
  })

  it('still returns 404 for a genuinely unknown path', async () => {
    const res = await api('GET', '/v1/widgets')
    expect(res.status).toBe(404)
  })

  it('includes a self link on a resource', async () => {
    const { user, token } = await seedUser({ email: 'a@example.com' })
    const res = await api('GET', `/v1/users/${user.id}`, { token })
    expect(res.body.data.links.self).toBe(`/v1/users/${user.id}`)
  })

  it('returns 404 for a non-existent id via PUT-known path', async () => {
    const { token } = await seedUser({
      email: 'admin@example.com',
      role: 'ADMIN',
    })
    const res = await api('GET', `/v1/users/${MISSING_ID}`, { token })
    expect(res.status).toBe(404)
  })
})
