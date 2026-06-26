/**
 * Domain-level errors. The application layer throws these without any knowledge
 * of HTTP; the HTTP error handler is the single place that maps them onto status
 * codes and JSON:API error documents. This keeps the business logic transport
 * agnostic (Dependency Inversion) and the status codes consistent.
 */

export abstract class AppError extends Error {
  abstract readonly status: number
  abstract readonly code: string

  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

/** The request is malformed or asks for an unsupported feature. */
export class BadRequestError extends AppError {
  readonly status = 400
  readonly code = 'BAD_REQUEST'
}

/** The request lacks valid authentication credentials. */
export class UnauthorizedError extends AppError {
  readonly status = 401
  readonly code = 'UNAUTHORIZED'
}

/** The caller is authenticated but not permitted to perform the action. */
export class ForbiddenError extends AppError {
  readonly status = 403
  readonly code = 'FORBIDDEN'
}

/** The requested resource does not exist. */
export class NotFoundError extends AppError {
  readonly status = 404
  readonly code = 'NOT_FOUND'
}

/** The request conflicts with the current state (e.g. duplicate email). */
export class ConflictError extends AppError {
  readonly status = 409
  readonly code = 'CONFLICT'
}

/** The HTTP method is not supported for this resource. */
export class MethodNotAllowedError extends AppError {
  readonly status = 405
  readonly code = 'METHOD_NOT_ALLOWED'

  constructor(readonly allow: readonly string[]) {
    super(`Allowed methods: ${allow.join(', ')}`)
  }
}

/** The request body uses an unsupported media type. */
export class UnsupportedMediaTypeError extends AppError {
  readonly status = 415
  readonly code = 'UNSUPPORTED_MEDIA_TYPE'
}

/** The server cannot produce a representation acceptable to the client. */
export class NotAcceptableError extends AppError {
  readonly status = 406
  readonly code = 'NOT_ACCEPTABLE'
}

/** A conditional request (If-Match) failed the precondition. */
export class PreconditionFailedError extends AppError {
  readonly status = 412
  readonly code = 'PRECONDITION_FAILED'
}
