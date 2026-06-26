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

```
src/
├── config/        validated environment access
├── db/            Drizzle connection + schema
├── shared/        domain errors + JSON:API helpers
├── auth/          password hashing, JWT, auth service
├── users/         user types, repository, service, serializer
├── http/          Elysia routes, auth plugin, error handler, schemas
├── scripts/       create-admin bootstrap script
├── app.ts         builds the Elysia app from a container
├── container.ts   composition root
└── index.ts       process entrypoint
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

All requests and responses use the JSON:API media type
`application/vnd.api+json`. Endpoints under `/users` require an
`Authorization: Bearer <access_token>` header.

### Authentication

| Method | Path             | Description                            |
| ------ | ---------------- | ------------------------------------- |
| POST   | `/auth/register` | Register a new `USER`, returns a token |
| POST   | `/auth/login`    | Authenticate, returns a token          |

```bash
# Register
curl -X POST http://localhost:3000/auth/register \
  -H 'content-type: application/json' \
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
curl -X POST http://localhost:3000/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"john@example.com","password":"password123"}'
```

### Users

| Method | Path         | USER               | ADMIN               |
| ------ | ------------ | ------------------ | ------------------- |
| GET    | `/users`     | 403                | List all users      |
| GET    | `/users/:id` | Self only          | Any user            |
| PATCH  | `/users/:id` | Self, not own role | Any user, any field |
| DELETE | `/users/:id` | 403                | Any user (not self) |

```bash
# Update own name
curl -X PATCH http://localhost:3000/users/<id> \
  -H "authorization: Bearer <token>" \
  -H 'content-type: application/json' \
  -d '{"data":{"type":"users","attributes":{"name":"New Name"}}}'
```

### Status codes

| Code | Meaning                                                    |
| ---- | --------------------------------------------------------- |
| 200  | OK                                                        |
| 201  | Created (register)                                       |
| 204  | No Content (delete)                                      |
| 401  | Missing/invalid token, or wrong login credentials       |
| 403  | Authenticated but not permitted (incl. self-delete)     |
| 404  | Resource does not exist (admin acting on an unknown user) |
| 409  | Conflict (email already in use)                         |
| 422  | Validation failed                                       |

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
- **Registration always creates a `USER`.** Role elevation is admin-only, via
  `PATCH /users/:id`. Bootstrap the first admin with `create-admin`.
- **Passwords** are stored only as argon2id hashes and never serialized.
