import { Elysia } from 'elysia'

import {
  BadRequestError,
  NotAcceptableError,
  UnsupportedMediaTypeError,
} from '../errors'
import { JSON_API_MEDIA_TYPE } from '../jsonapi'

const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH'])

// JSON:API query families this API does not implement. Per the spec, a server
// must reject a request that uses an unsupported family rather than ignore it.
const UNSUPPORTED_QUERY = ['include', 'sort', 'filter', 'fields']

/**
 * Enforces JSON:API content negotiation and query handling:
 *  - requests with a body must use `application/vnd.api+json` (or `application/
 *    json`); the JSON:API type must not carry media-type parameters → 415.
 *  - the Accept header, when present, must allow the JSON:API media type → 406.
 *  - unsupported query families (include/sort/filter/fields) → 400.
 */
export const contentNegotiation = new Elysia({
  name: 'content-negotiation',
}).onRequest(({ request }) => {
  // The OpenAPI docs/spec are not JSON:API resources; skip negotiation for them.
  if (new URL(request.url).pathname.startsWith('/openapi')) {
    return
  }

  if (BODY_METHODS.has(request.method) && hasBody(request)) {
    assertSupportedContentType(request.headers.get('content-type'))
  }

  const accept = request.headers.get('accept')
  if (accept && !accepts(accept)) {
    throw new NotAcceptableError(
      'This endpoint can only produce application/vnd.api+json',
    )
  }

  assertSupportedQuery(request)
})

function assertSupportedQuery(request: Request): void {
  const { searchParams } = new URL(request.url)
  for (const key of searchParams.keys()) {
    const family = key.replace(/\[.*$/, '')
    if (UNSUPPORTED_QUERY.includes(family)) {
      throw new BadRequestError(
        `The '${family}' query parameter is not supported`,
      )
    }
  }
}

function hasBody(request: Request): boolean {
  // Reliable across both network requests and in-process `app.handle` calls,
  // where Content-Length is not set. `body` is a stream only when one was sent.
  if (request.body !== null) {
    return true
  }
  const length = request.headers.get('content-length')
  return length !== null && length !== '0'
}

function assertSupportedContentType(raw: string | null): void {
  if (!raw) {
    throw new UnsupportedMediaTypeError('A Content-Type header is required')
  }

  const [base = '', ...params] = raw.split(';').map((part) => part.trim())
  const mediaType = base.toLowerCase()

  if (mediaType !== JSON_API_MEDIA_TYPE && mediaType !== 'application/json') {
    throw new UnsupportedMediaTypeError(
      `Unsupported Content-Type: ${mediaType}`,
    )
  }
  // JSON:API forbids media-type parameters on its own media type.
  if (mediaType === JSON_API_MEDIA_TYPE && params.length > 0) {
    throw new UnsupportedMediaTypeError(
      'The JSON:API media type must not include parameters',
    )
  }
}

function accepts(accept: string): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean)

  for (const token of tokens) {
    const [base = '', ...params] = token.split(';').map((part) => part.trim())
    const type = base.toLowerCase()

    if (
      type === '*/*' ||
      type === 'application/*' ||
      type === 'application/json'
    ) {
      return true
    }
    // The JSON:API type is acceptable only when unmodified (ignoring `q`).
    if (type === JSON_API_MEDIA_TYPE) {
      const modifiers = params.filter((param) => !param.startsWith('q='))
      if (modifiers.length === 0) {
        return true
      }
    }
  }

  return false
}
