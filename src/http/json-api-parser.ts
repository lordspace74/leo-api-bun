import { Elysia } from 'elysia'

import { JSON_API_MEDIA_TYPE } from '../shared/jsonapi'

/**
 * Elysia only auto-parses `application/json`. This teaches route groups to parse
 * the JSON:API media type as JSON too, so handlers receive a decoded body.
 */
export const jsonApiParser = new Elysia({ name: 'json-api-parser' }).onParse(
  { as: 'scoped' },
  ({ request }) => {
    const contentType = request.headers.get('content-type') ?? ''
    const mediaType = contentType.split(';')[0]?.trim().toLowerCase()
    if (mediaType === JSON_API_MEDIA_TYPE) {
      return request.json()
    }
  },
)
