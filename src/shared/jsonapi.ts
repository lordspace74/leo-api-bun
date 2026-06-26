/**
 * Minimal helpers for producing JSON:API compliant documents.
 *
 * See https://jsonapi.org/format/. We only implement the subset this API needs:
 * single-resource documents, collection documents and error documents.
 */

export const JSON_API_MEDIA_TYPE = 'application/vnd.api+json'

export interface ResourceObject<A = Record<string, unknown>> {
  type: string
  id: string
  attributes: A
}

export interface ErrorObject {
  status: string
  code: string
  title: string
  detail?: string
  source?: { pointer?: string; parameter?: string }
}

export interface ResourceDocument<A = Record<string, unknown>> {
  data: ResourceObject<A>
  meta?: Record<string, unknown>
}

export interface CollectionDocument<A = Record<string, unknown>> {
  data: ResourceObject<A>[]
  meta?: Record<string, unknown>
}

export interface ErrorDocument {
  errors: ErrorObject[]
}

export function resourceDocument<A>(
  data: ResourceObject<A>,
  meta?: Record<string, unknown>,
): ResourceDocument<A> {
  return meta ? { data, meta } : { data }
}

export function collectionDocument<A>(
  data: ResourceObject<A>[],
  meta?: Record<string, unknown>,
): CollectionDocument<A> {
  return meta ? { data, meta } : { data }
}

export function errorDocument(errors: ErrorObject[]): ErrorDocument {
  return { errors }
}
