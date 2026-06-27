import { Elysia } from 'elysia'
import { PreconditionFailedError } from '../../shared/errors'
import { userEtag } from '../../shared/http/etag'
import { userOperations } from '../../shared/http/openapi'
import {
  paginationLinks,
  paginationMeta,
  parsePagination,
} from '../../shared/http/pagination'
import {
  assertResourceId,
  assertResourceType,
} from '../../shared/http/resource'
import {
  API_PREFIX,
  collectionDocument,
  resourceDocument,
} from '../../shared/jsonapi'
import { authPlugin, requireActor } from '../auth/auth.plugin'
import type { TokenService } from '../auth/token.service'
import {
  createUserBody,
  idParam,
  listUsersQuery,
  updateUserBody,
} from './user.schemas'
import { serializeUser } from './user.serializer'
import type { UserService } from './user.service'

const PRIVATE_CACHE = 'private, no-cache'

/**
 * User resource routes. Each handler resolves the authenticated actor and
 * delegates authorisation to the UserService, keeping the controller thin.
 */
export function userRoutes(users: UserService, tokens: TokenService) {
  return new Elysia({ prefix: `${API_PREFIX}/users` })
    .use(authPlugin(tokens))
    .get(
      '/',
      async ({ actor, query, set }) => {
        const current = requireActor(actor)
        const page = parsePagination(query)
        const result = await users.list(current, page)

        set.headers['cache-control'] = PRIVATE_CACHE
        return collectionDocument(result.users.map(serializeUser), {
          meta: paginationMeta(result.page, result.total),
          links: paginationLinks('/users', result.page, result.total),
        })
      },
      { query: listUsersQuery, detail: userOperations.list },
    )
    .post(
      '/',
      async ({ actor, body, set }) => {
        const current = requireActor(actor)
        assertResourceType(body.data.type, 'users')
        const user = await users.create(current, body.data.attributes)

        set.status = 201
        set.headers.location = `${API_PREFIX}/users/${user.id}`
        set.headers.etag = userEtag(user)
        return resourceDocument(serializeUser(user))
      },
      { body: createUserBody, parse: 'json', detail: userOperations.create },
    )
    .get(
      '/:id',
      async ({ actor, params, headers, set }) => {
        const current = requireActor(actor)
        const user = await users.getById(current, params.id)
        const etag = userEtag(user)

        set.headers['cache-control'] = PRIVATE_CACHE
        set.headers.etag = etag

        // Conditional GET: unchanged since the client last saw it.
        if (headers['if-none-match'] === etag) {
          set.status = 304
          return
        }

        return resourceDocument(serializeUser(user), {
          links: { self: `${API_PREFIX}/users/${user.id}` },
        })
      },
      { params: idParam, detail: userOperations.getById },
    )
    .patch(
      '/:id',
      async ({ actor, params, body, headers, set }) => {
        const current = requireActor(actor)
        assertResourceType(body.data.type, 'users')
        assertResourceId(body.data.id, params.id)

        // Optimistic concurrency: reject if the resource changed since If-Match.
        const ifMatch = headers['if-match']
        if (ifMatch) {
          const existing = await users.getById(current, params.id)
          if (userEtag(existing) !== ifMatch) {
            throw new PreconditionFailedError(
              'The user has been modified since it was last fetched',
            )
          }
        }

        const user = await users.update(
          current,
          params.id,
          body.data.attributes,
        )
        set.headers.etag = userEtag(user)
        return resourceDocument(serializeUser(user), {
          links: { self: `${API_PREFIX}/users/${user.id}` },
        })
      },
      {
        params: idParam,
        body: updateUserBody,
        parse: 'json',
        detail: userOperations.update,
      },
    )
    .delete(
      '/:id',
      async ({ actor, params, set }) => {
        const current = requireActor(actor)
        await users.delete(current, params.id)
        set.status = 204
      },
      { params: idParam, detail: userOperations.remove },
    )
}
