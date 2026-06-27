import type { User } from '../../modules/users/user.types'

/**
 * A weak ETag derived from the user's id and last-modified timestamp. Any update
 * bumps `updatedAt`, so the tag changes, enabling conditional GET (If-None-Match
 * → 304) and optimistic concurrency on PATCH (If-Match → 412).
 */
export function userEtag(user: User): string {
  return `W/"${user.id}.${user.updatedAt.getTime()}"`
}
