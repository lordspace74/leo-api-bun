import { Elysia, type ValidationError } from 'elysia'

import { AppError, MethodNotAllowedError } from '../shared/errors'
import {
  API_PREFIX,
  type ErrorObject,
  errorDocument,
  JSON_API_MEDIA_TYPE,
} from '../shared/jsonapi'

/**
 * Known resource paths and the methods they support. Used to turn Elysia's
 * generic NOT_FOUND (raised for an unknown method on a known path) into a
 * correct 405 with an `Allow` header.
 */
const ROUTE_METHODS: { pattern: RegExp; methods: string[] }[] = [
  { pattern: new RegExp(`^${API_PREFIX}/users/?$`), methods: ['GET', 'POST'] },
  {
    pattern: new RegExp(`^${API_PREFIX}/users/[^/]+/?$`),
    methods: ['GET', 'PATCH', 'DELETE'],
  },
]

/**
 * Translates thrown errors into JSON:API error documents with the correct HTTP
 * status. This is the single transport-aware place that knows about status
 * codes; services stay HTTP agnostic and just throw AppError subclasses.
 */
export const errorHandler = new Elysia({ name: 'error-handler' }).onError(
  { as: 'global' },
  ({ code, error, set, request }) => {
    set.headers['content-type'] = JSON_API_MEDIA_TYPE

    // Our own domain errors carry their status and code.
    if (error instanceof AppError) {
      set.status = error.status
      if (error instanceof MethodNotAllowedError) {
        set.headers.allow = error.allow.join(', ')
      }
      return errorDocument([
        {
          status: String(error.status),
          code: error.code,
          title: error.message,
        },
      ])
    }

    // Request body / params failed schema validation.
    if (code === 'VALIDATION') {
      set.status = 422
      return errorDocument(validationErrors(error as ValidationError))
    }

    if (code === 'NOT_FOUND') {
      // A known path with an unsupported method is a 405, not a 404.
      const allowed = allowedMethodsFor(request)
      if (allowed) {
        set.status = 405
        set.headers.allow = allowed.join(', ')
        return errorDocument([
          {
            status: '405',
            code: 'METHOD_NOT_ALLOWED',
            title: `Allowed methods: ${allowed.join(', ')}`,
          },
        ])
      }

      set.status = 404
      return errorDocument([
        { status: '404', code: 'NOT_FOUND', title: 'Resource not found' },
      ])
    }

    // Anything else is an unexpected server fault.
    set.status = 500
    return errorDocument([
      {
        status: '500',
        code: 'INTERNAL_SERVER_ERROR',
        title: 'Internal server error',
      },
    ])
  },
)

function allowedMethodsFor(request: Request): string[] | null {
  const { pathname } = new URL(request.url)
  for (const route of ROUTE_METHODS) {
    if (
      route.pattern.test(pathname) &&
      !route.methods.includes(request.method)
    ) {
      return route.methods
    }
  }
  return null
}

function validationErrors(error: ValidationError): ErrorObject[] {
  const all = error.all ?? []
  const mapped = all
    .filter((item): item is typeof item & { path: string } => 'path' in item)
    .map((item) => ({
      status: '422',
      code: 'VALIDATION_ERROR',
      title: 'Validation failed',
      detail: item.message,
      source: { pointer: item.path },
    }))

  return mapped.length > 0
    ? mapped
    : [{ status: '422', code: 'VALIDATION_ERROR', title: 'Validation failed' }]
}
