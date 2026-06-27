import type { Pagination } from '../../modules/users/user.service'
import { API_PREFIX, type Links } from '../jsonapi'

export const DEFAULT_PAGE_SIZE = 20
export const MAX_PAGE_SIZE = 100

export interface PageQuery {
  'page[number]'?: string
  'page[size]'?: string
}

/** Parses and clamps JSON:API `page[number]` / `page[size]` query params. */
export function parsePagination(query: PageQuery): Pagination {
  const number = Math.max(1, toInt(query['page[number]'], 1))
  const size = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, toInt(query['page[size]'], DEFAULT_PAGE_SIZE)),
  )
  return { number, size }
}

function toInt(value: string | undefined, fallback: number): number {
  if (value === undefined) {
    return fallback
  }
  const parsed = Number(value)
  return Number.isInteger(parsed) ? parsed : fallback
}

function totalPages(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size))
}

/** Top-level pagination links (self/first/last/prev/next) for a collection. */
export function paginationLinks(
  resourcePath: string,
  page: Pagination,
  total: number,
): Links {
  const pages = totalPages(total, page.size)
  const url = (n: number) =>
    `${API_PREFIX}${resourcePath}?page[number]=${n}&page[size]=${page.size}`

  return {
    self: url(page.number),
    first: url(1),
    last: url(pages),
    prev: page.number > 1 ? url(page.number - 1) : null,
    next: page.number < pages ? url(page.number + 1) : null,
  }
}

/** Top-level pagination meta describing the current slice. */
export function paginationMeta(page: Pagination, total: number) {
  return {
    page: {
      number: page.number,
      size: page.size,
      total,
      totalPages: totalPages(total, page.size),
    },
  }
}
