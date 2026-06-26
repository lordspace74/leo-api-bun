/**
 * Minimal helpers for producing JSON:API compliant documents.
 *
 * See https://jsonapi.org/format/. We only implement the subset this API needs:
 * single-resource documents, collection documents and error documents.
 */

export const JSON_API_MEDIA_TYPE = 'application/vnd.api+json'

/** Base path under which all resources are exposed (API versioning). */
export const API_PREFIX = '/v1'

export interface Links {
  self?: string
  first?: string
  last?: string
  prev?: string | null
  next?: string | null
}

export interface ResourceObject<A = Record<string, unknown>> {
  type: string
  id: string
  attributes: A
  links?: Links
}

export interface ErrorObject {
  status: string
  code: string
  title: string
  detail?: string
  source?: { pointer?: string; parameter?: string }
}

export interface DocumentOptions {
  meta?: Record<string, unknown>
  links?: Links
}

export interface ResourceDocument<A = Record<string, unknown>> {
  data: ResourceObject<A>
  meta?: Record<string, unknown>
  links?: Links
}

export interface CollectionDocument<A = Record<string, unknown>> {
  data: ResourceObject<A>[]
  meta?: Record<string, unknown>
  links?: Links
}

export interface ErrorDocument {
  errors: ErrorObject[]
}

export function resourceDocument<A>(
  data: ResourceObject<A>,
  options: DocumentOptions = {},
): ResourceDocument<A> {
  return { data, ...options }
}

export function collectionDocument<A>(
  data: ResourceObject<A>[],
  options: DocumentOptions = {},
): CollectionDocument<A> {
  return { data, ...options }
}

export function errorDocument(errors: ErrorObject[]): ErrorDocument {
  return { errors }
}
