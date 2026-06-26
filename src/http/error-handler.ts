import { Elysia, type ValidationError } from 'elysia'

import { AppError } from '../shared/errors'
import {
  type ErrorObject,
  errorDocument,
  JSON_API_MEDIA_TYPE,
} from '../shared/jsonapi'

/**
 * Translates thrown errors into JSON:API error documents with the correct HTTP
 * status. This is the single transport-aware place that knows about status
 * codes; services stay HTTP agnostic and just throw AppError subclasses.
 */
export const errorHandler = new Elysia({ name: 'error-handler' }).onError(
  { as: 'global' },
  ({ code, error, set }) => {
    set.headers['content-type'] = JSON_API_MEDIA_TYPE

    // Our own domain errors carry their status and code.
    if (error instanceof AppError) {
      set.status = error.status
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

    // Unknown route.
    if (code === 'NOT_FOUND') {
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
