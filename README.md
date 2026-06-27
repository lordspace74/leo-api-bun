# leo-api-bun

A RESTful users API built with **Bun**, **Elysia**, **Drizzle ORM** and
**PostgreSQL**, following the [JSON:API](https://jsonapi.org/) specification.

Users can be created, read, updated and deleted with role-based access control
(`USER` / `ADMIN`), JWT authentication, request validation and a full
integration test suite.

## Stack

| Concern        | Choice                                  |
| -------------- | --------------------------------------- |
| Runtime        | Bun                                     |
| HTTP framework | Elysia                                  |
| Database       | PostgreSQL                              |
| ORM / migrations | Drizzle ORM + Drizzle Kit             |
| Auth           | JWT (HS256, via `jose`)                 |
| Passwords      | `Bun.password` (argon2id)               |
| Validation     | Elysia schemas (TypeBox)                |
| Lint / format  | Biome                                   |
| Tests          | `bun test`                              |

## Architecture

The code is organised in layers; each depends only on the abstraction below it,
so business logic stays free of HTTP and database concerns (SOLID / DIP).

```
HTTP (Elysia)      routes · auth plugin · error handler · validation schemas
   │
Application        AuthService · UserService          ← authorisation rules
   │  (interfaces)
Domain             UserRepository · PasswordHasher · TokenService
   │
Infrastructure     Drizzle repository · Bun.password · jose · Postgres
```

`src/container.ts` is the composition root — the single place where concrete
implementations are wired to their interfaces. Tests reuse the same graph.

The code is organised by **feature** (vertical slices), not by technical layer:
each module owns its routes, schemas, service, repository and serializer, so
adding an entity means adding one folder. Cross-cutting HTTP plumbing lives in a
shared kernel.

```
src/
├── config/             validated environment access
├── db/                 Drizzle connection + schema
├── shared/
│   ├── errors.ts       transport-agnostic domain errors
│   ├── jsonapi.ts      JSON:API document helpers
│   └── http/           HTTP kernel (entity-agnostic):
│                       error handler, content negotiation, OpenAPI metadata,
│                       ETag, pagination, resource type/id assertions, fields
├── modules/
│   ├── auth/           routes, schemas, auth/token/password services, auth plugin
│   └── users/          routes, schemas, service, repository, serializer, types
├── scripts/            create-admin bootstrap script
├── app.ts              builds the Elysia app from a container
├── container.ts        composition root
└── index.ts            process entrypoint
```

## Prerequisites

- [Bun](https://bun.sh) ≥ 1.3
- A running PostgreSQL server (e.g. `brew install postgresql@16`)

## Setup

```bash
# 1. Install dependencies
bun install

# 2. Create the databases
createdb leo_api_bun
createdb leo_api_bun_test

# 3. Configure environment
cp .env.example .env        # then edit DATABASE_URL / JWT_SECRET

# 4. Apply migrations
bun run db:migrate

# 5. Run
bun run dev                 # watch mode at http://localhost:3000
```

Create the first administrator (registration only creates `USER`s):

```bash
bun run create-admin admin@example.com password123 "Site Admin"
```

## Environment variables

| Variable         | Required | Default | Description                       |
| ---------------- | -------- | ------- | --------------------------------- |
| `DATABASE_URL`   | yes      | —       | Postgres connection string        |
| `JWT_SECRET`     | yes      | —       | Secret used to sign access tokens |
| `JWT_EXPIRES_IN` | no       | `1h`    | Access token lifetime             |
| `PORT`           | no       | `3000`  | HTTP port                         |

`bun test` sets `NODE_ENV=test`, which loads `.env.test` and targets
`leo_api_bun_test`.

## API

All resources live under the versioned base path `/v1`. Requests and responses
use the JSON:API media type `application/vnd.api+json` (the API also accepts
`application/json` on request bodies). Endpoints under `/v1/users` require an
`Authorization: Bearer <access_token>` header.

Content negotiation is enforced: an unsupported request `Content-Type` yields
`415`, and an `Accept` header that cannot be satisfied yields `406`. CORS and
preflight (`OPTIONS`) requests are handled. The unversioned `/health` endpoint
reports liveness and database connectivity.

### Interactive documentation (OpenAPI 3)

The API exports an OpenAPI 3 document generated from the route schemas and
enriched with response/header/security metadata:

- **`GET /openapi`** — interactive docs UI
- **`GET /openapi/json`** — the raw OpenAPI 3 spec

```bash
curl http://localhost:3000/openapi/json | jq .      # inspect
curl -s http://localhost:3000/openapi/json -o openapi.json   # save / import
```

### Authentication

| Method | Path                | Description                            |
| ------ | ------------------- | -------------------------------------- |
| POST   | `/v1/auth/register` | Register a new `USER`, returns a token |
| POST   | `/v1/auth/login`    | Authenticate, returns a token          |

`POST /v1/auth/register` responds `201 Created` with a `Location` header
pointing at the new user.

```bash
# Register
curl -X POST http://localhost:3000/v1/auth/register \
  -H 'content-type: application/vnd.api+json' \
  -d '{"data":{"type":"users","attributes":{
        "name":"John Doe","email":"john@example.com","password":"password123"}}}'
```

```jsonc
// 201 Created
{
  "data": {
    "type": "users",
    "id": "…",
    "attributes": { "name": "John Doe", "email": "john@example.com", "role": "USER", "createdAt": "…", "updatedAt": "…" }
  },
  "meta": { "access_token": "eyJ…" }
}
```

```bash
# Login
curl -X POST http://localhost:3000/v1/auth/login \
  -H 'content-type: application/vnd.api+json' \
  -d '{"email":"john@example.com","password":"password123"}'
```

### Users

| Method | Path            | USER               | ADMIN               |
| ------ | --------------- | ------------------ | ------------------- |
| GET    | `/v1/users`     | 403                | List (paginated)    |
| POST   | `/v1/users`     | 403                | Create any user     |
| GET    | `/v1/users/:id` | Self only          | Any user            |
| PATCH  | `/v1/users/:id` | Self, not own role | Any user, any field |
| DELETE | `/v1/users/:id` | 403                | Any user (not self) |

```bash
# Update own name
curl -X PATCH http://localhost:3000/v1/users/<id> \
  -H "authorization: Bearer <token>" \
  -H 'content-type: application/vnd.api+json' \
  -d '{"data":{"type":"users","attributes":{"name":"New Name"}}}'
```

#### Pagination

`GET /v1/users` accepts `page[number]` (default `1`) and `page[size]` (default
`20`, max `100`) and returns top-level `meta.page` and `links`
(`self`/`first`/`last`/`prev`/`next`):

```bash
curl "http://localhost:3000/v1/users?page[number]=1&page[size]=20" \
  -H "authorization: Bearer <admin-token>"
```

#### Conditional requests (ETag)

`GET /v1/users/:id` returns an `ETag`. Use it for:

- **Caching** — resend it as `If-None-Match`; an unchanged resource returns
  `304 Not Modified`.
- **Optimistic concurrency** — send it as `If-Match` on `PATCH`; if the resource
  changed in the meantime the request fails with `412 Precondition Failed`.

### Status codes

| Code | Meaning                                                     |
| ---- | ---------------------------------------------------------- |
| 200  | OK                                                         |
| 201  | Created (register, admin create) — includes `Location`    |
| 204  | No Content (delete)                                        |
| 304  | Not Modified (conditional GET)                             |
| 400  | Bad Request (unsupported query family)                    |
| 401  | Missing/invalid token, or wrong login credentials         |
| 403  | Authenticated but not permitted (incl. self-delete)       |
| 404  | Resource does not exist (admin acting on an unknown user) |
| 405  | Method not allowed (includes an `Allow` header)           |
| 406  | Not Acceptable (`Accept` cannot be satisfied)             |
| 409  | Conflict (email in use, or `type`/`id` mismatch)          |
| 412  | Precondition Failed (stale `If-Match`)                    |
| 415  | Unsupported Media Type (bad request `Content-Type`)       |
| 422  | Validation failed                                         |

Authorisation is checked **before** existence, so a `USER` probing another id
always receives `403` (never leaking whether that id exists).

## Scripts

| Script                 | Description                           |
| ---------------------- | ------------------------------------- |
| `bun run dev`          | Start in watch mode                   |
| `bun run start`        | Start once                            |
| `bun test`             | Run the test suite                    |
| `bun run typecheck`    | `tsc --noEmit`                        |
| `bun run lint`         | Biome lint                            |
| `bun run check`        | Biome format + lint + fix             |
| `bun run db:generate`  | Generate a migration from the schema  |
| `bun run db:migrate`   | Apply migrations                      |
| `bun run db:studio`    | Open Drizzle Studio                   |
| `bun run create-admin` | Create or promote an ADMIN user       |

## Testing

```bash
bun test
```

Tests drive the app in-process via `app.handle(request)` against
`leo_api_bun_test`, covering registration, login, the full role-based
permission matrix, self-delete protection and all relevant status codes.

## Design notes

- **`access_token` is not persisted.** It is an authentication artefact returned
  in the response `meta`, not a stored attribute of the user resource.
- **Registration always creates a `USER`.** Creating users with an arbitrary role
  is admin-only via `POST /v1/users`; role elevation also happens via
  `PATCH /v1/users/:id`. Bootstrap the first admin with `create-admin`.
- **Passwords** are stored only as argon2id hashes and never serialized.
- **API is versioned** under `/v1`, so breaking changes can ship under a new
  prefix without disrupting existing clients.

### JSON:API conformance

The API conforms to [JSON:API 1.1](https://jsonapi.org/format/) for the
implemented subset:

- Documents use `application/vnd.api+json`; `415`/`406` content negotiation is
  enforced (request bodies may also use `application/json` for convenience).
- Resource objects carry `type`, `id`, `attributes` and a self link; documents
  expose top-level `links` and (for collections) pagination `links`/`meta`.
- Create/update requests must use a resource object whose `type` matches the
  collection and (on `PATCH`) whose `id` matches the URL — a mismatch is `409`.
- Unsupported query families (`include`, `sort`, `filter`, `fields[...]`) are
  rejected with `400` rather than silently ignored.

Optional features that do not apply to this single-resource API are omitted:
sparse fieldsets, sorting, filtering, `include`/compound documents and
relationships. `POST /v1/auth/login` is an authentication action and is
intentionally outside the JSON:API resource model.
