import { ConflictError } from '../shared/errors'

/**
 * JSON:API requires the `type` of a resource object in a request to match the
 * endpoint's collection, and (for updates) its `id` to match the URL. A mismatch
 * is a 409 Conflict, not a validation error.
 * See https://jsonapi.org/format/#crud-updating-responses-409.
 */
export function assertResourceType(type: string, expected: string): void {
  if (type !== expected) {
    throw new ConflictError(`Resource type must be '${expected}'`)
  }
}

export function assertResourceId(id: string, expected: string): void {
  if (id !== expected) {
    throw new ConflictError('Resource id does not match the endpoint')
  }
}
