import { Elysia } from 'elysia'

import type { TokenService } from '../auth/token.service'
import { collectionDocument, resourceDocument } from '../shared/jsonapi'
import { serializeUser } from '../users/user.serializer'
import type { UserService } from '../users/user.service'
import { authPlugin, requireActor } from './auth.plugin'
import { idParam, updateUserBody } from './schemas'

/**
 * User resource routes. Each handler resolves the authenticated actor and
 * delegates authorisation to the UserService, keeping the controller thin.
 */
export function userRoutes(users: UserService, tokens: TokenService) {
  return new Elysia({ prefix: '/users' })
    .use(authPlugin(tokens))
    .get('/', async ({ actor }) => {
      const current = requireActor(actor)
      const list = await users.list(current)
      return collectionDocument(list.map(serializeUser))
    })
    .get(
      '/:id',
      async ({ actor, params }) => {
        const current = requireActor(actor)
        const user = await users.getById(current, params.id)
        return resourceDocument(serializeUser(user))
      },
      { params: idParam },
    )
    .patch(
      '/:id',
      async ({ actor, params, body }) => {
        const current = requireActor(actor)
        const user = await users.update(
          current,
          params.id,
          body.data.attributes,
        )
        return resourceDocument(serializeUser(user))
      },
      { params: idParam, body: updateUserBody },
    )
    .delete(
      '/:id',
      async ({ actor, params, set }) => {
        const current = requireActor(actor)
        await users.delete(current, params.id)
        set.status = 204
      },
      { params: idParam },
    )
}
