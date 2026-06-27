import type { OpenAPIV3 } from 'openapi-types'

import { JSON_API_MEDIA_TYPE } from '../jsonapi'

/**
 * Centralised OpenAPI 3 metadata. Request bodies, params and query are derived
 * automatically by @elysiajs/openapi from each route's validation schema (the
 * routes use `parse: 'json'` so the plugin can resolve the body media type);
 * this module supplies what schemas can't express: response bodies (as JSON:API
 * documents), response headers, security and human-readable descriptions.
 */

const ref = (name: string): OpenAPIV3.ReferenceObject => ({
  $ref: `#/components/schemas/${name}`,
})

type HeaderMap = Record<string, OpenAPIV3.HeaderObject>

function jsonApiResponse(
  schema: string,
  description: string,
  headers?: HeaderMap,
): OpenAPIV3.ResponseObject {
  return {
    description,
    ...(headers ? { headers } : {}),
    content: { [JSON_API_MEDIA_TYPE]: { schema: ref(schema) } },
  }
}

function emptyResponse(
  description: string,
  headers?: HeaderMap,
): OpenAPIV3.ResponseObject {
  return { description, ...(headers ? { headers } : {}) }
}

const errorResponse = (description: string): OpenAPIV3.ResponseObject =>
  jsonApiResponse('ErrorDocument', description)

const locationHeader: HeaderMap = {
  Location: {
    description: 'URL of the created user',
    schema: { type: 'string' },
  },
}

const etagHeader: HeaderMap = {
  ETag: {
    description: 'Entity tag for caching and optimistic concurrency',
    schema: { type: 'string' },
  },
}

const bearer: OpenAPIV3.SecurityRequirementObject[] = [{ bearerAuth: [] }]

// --- Reusable component schemas (JSON:API document shapes) ---

const userResource: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['type', 'id', 'attributes'],
  properties: {
    type: { type: 'string', example: 'users' },
    id: { type: 'string', format: 'uuid' },
    attributes: {
      type: 'object',
      required: ['name', 'email', 'role', 'createdAt', 'updatedAt'],
      properties: {
        name: { type: 'string' },
        email: { type: 'string', format: 'email' },
        role: { type: 'string', enum: ['USER', 'ADMIN'] },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
      },
    },
    links: { type: 'object', properties: { self: { type: 'string' } } },
  },
}

const paginationLinksSchema: OpenAPIV3.SchemaObject = {
  type: 'object',
  properties: {
    self: { type: 'string' },
    first: { type: 'string' },
    last: { type: 'string' },
    prev: { type: 'string', nullable: true },
    next: { type: 'string', nullable: true },
  },
}

const errorObject: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['status', 'code', 'title'],
  properties: {
    status: { type: 'string' },
    code: { type: 'string' },
    title: { type: 'string' },
    detail: { type: 'string' },
    source: {
      type: 'object',
      properties: {
        pointer: { type: 'string' },
        parameter: { type: 'string' },
      },
    },
  },
}

const schemas: Record<string, OpenAPIV3.SchemaObject> = {
  UserResource: userResource,
  UserDocument: {
    type: 'object',
    required: ['data'],
    properties: {
      data: ref('UserResource'),
      links: { type: 'object', properties: { self: { type: 'string' } } },
    },
  },
  AuthDocument: {
    type: 'object',
    required: ['data', 'meta'],
    properties: {
      data: ref('UserResource'),
      meta: {
        type: 'object',
        required: ['access_token'],
        properties: { access_token: { type: 'string' } },
      },
    },
  },
  UserCollectionDocument: {
    type: 'object',
    required: ['data'],
    properties: {
      data: { type: 'array', items: ref('UserResource') },
      meta: {
        type: 'object',
        properties: {
          page: {
            type: 'object',
            properties: {
              number: { type: 'integer' },
              size: { type: 'integer' },
              total: { type: 'integer' },
              totalPages: { type: 'integer' },
            },
          },
        },
      },
      links: paginationLinksSchema,
    },
  },
  ErrorDocument: {
    type: 'object',
    required: ['errors'],
    properties: { errors: { type: 'array', items: errorObject } },
  },
}

export const openapiConfig = {
  documentation: {
    info: {
      title: 'leo-api-bun',
      version: '1.0.0',
      description:
        'A JSON:API users service. All resources live under /v1 and use the ' +
        'application/vnd.api+json media type.',
    },
    tags: [
      { name: 'Auth', description: 'Registration and login' },
      { name: 'Users', description: 'User resource (role-based access)' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas,
    },
  } satisfies Partial<OpenAPIV3.Document>,
}

// --- Per-operation metadata, referenced from the route definitions ---

export const authOperations = {
  register: {
    tags: ['Auth'],
    summary: 'Register a new user',
    description: 'Creates a USER and returns an access token in `meta`.',
    responses: {
      201: jsonApiResponse('AuthDocument', 'User created', locationHeader),
      409: errorResponse('Email already in use, or resource type mismatch'),
      415: errorResponse('Unsupported media type'),
      422: errorResponse('Validation failed'),
    },
  },
  login: {
    tags: ['Auth'],
    summary: 'Authenticate and receive an access token',
    responses: {
      200: jsonApiResponse('AuthDocument', 'Authenticated'),
      401: errorResponse('Invalid email or password'),
      415: errorResponse('Unsupported media type'),
      422: errorResponse('Validation failed'),
    },
  },
} satisfies Record<string, OpenAPIV3.OperationObject>

export const userOperations = {
  list: {
    tags: ['Users'],
    summary: 'List users (admin only, paginated)',
    security: bearer,
    responses: {
      200: jsonApiResponse('UserCollectionDocument', 'Paginated users'),
      400: errorResponse('Unsupported query parameter'),
      401: errorResponse('Authentication required'),
      403: errorResponse('Admin privileges required'),
      406: errorResponse('Not acceptable'),
    },
  },
  create: {
    tags: ['Users'],
    summary: 'Create a user (admin only)',
    security: bearer,
    responses: {
      201: jsonApiResponse('UserDocument', 'User created', {
        ...locationHeader,
        ...etagHeader,
      }),
      401: errorResponse('Authentication required'),
      403: errorResponse('Admin privileges required'),
      409: errorResponse('Email already in use, or resource type mismatch'),
      415: errorResponse('Unsupported media type'),
      422: errorResponse('Validation failed'),
    },
  },
  getById: {
    tags: ['Users'],
    summary: 'Get a user by id',
    description:
      'Send `If-None-Match` with a previously returned ETag for a conditional ' +
      'GET (304 when unchanged).',
    security: bearer,
    responses: {
      200: jsonApiResponse('UserDocument', 'The user', etagHeader),
      304: emptyResponse('Not modified'),
      401: errorResponse('Authentication required'),
      403: errorResponse('You may only view your own user'),
      404: errorResponse('User not found'),
    },
  },
  update: {
    tags: ['Users'],
    summary: 'Update a user',
    description:
      'Send `If-Match` with the current ETag for optimistic concurrency ' +
      '(412 if it no longer matches).',
    security: bearer,
    responses: {
      200: jsonApiResponse('UserDocument', 'Updated user', etagHeader),
      401: errorResponse('Authentication required'),
      403: errorResponse('Not permitted (e.g. changing your own role)'),
      404: errorResponse('User not found'),
      409: errorResponse('Resource id/type does not match the URL'),
      412: errorResponse('Precondition failed (stale If-Match)'),
      415: errorResponse('Unsupported media type'),
      422: errorResponse('Validation failed'),
    },
  },
  remove: {
    tags: ['Users'],
    summary: 'Delete a user (admin only)',
    security: bearer,
    responses: {
      204: emptyResponse('User deleted'),
      401: errorResponse('Authentication required'),
      403: errorResponse('Not permitted (admin only, cannot delete yourself)'),
      404: errorResponse('User not found'),
    },
  },
} satisfies Record<string, OpenAPIV3.OperationObject>
