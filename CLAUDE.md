# mediateka-api

A REST API for a personal media list. It uses Express 5, Prisma 7 with SQLite, and Zod 4. Each feature lives in its own folder (`src/auth/`, `src/media/`) and has four layers: `*.router.ts` validates, `*.controller.ts` handles HTTP, `*.service.ts` runs Prisma and throws `http-errors`, and `*.schema.ts` holds the Zod schemas.

## Docs

- `PRD.md`: what the product does and its business rules, including the open questions. Read it before you change behaviour in `src/media/` or `src/auth/`, or when a task needs a product rule the code does not show.
- `ROADMAP.md`: the planned tasks in priority order. Read it when you pick the next task or when the user asks what is planned.
- `docs/openapi.yaml`: the OpenAPI description, served with Swagger UI at `/docs`. When you add, remove or change an endpoint, update it in the same change. `npm test` fails when its method and path pairs differ from the routes in `src/app.ts`; it does not check fields, so keep bodies and responses in step yourself.
- `specs/`: one spec per feature, with its done criteria, edge cases and scope. Read the feature's spec before you plan, build or review that feature.

## Git

- Work and commit on `main`. This project uses no feature branches.

## Reuse before you write

Extend these instead of adding parallel ones.

Request handling:

- `validate({ body, query, params })` (`src/middleware/validate.ts`) is the only way a route validates input. The parsed body replaces `req.body`. Parsed query and params go to `res.locals.query` and `res.locals.params`, because `req.query` is read-only in Express 5. Controllers read them from there and type them with `Response<unknown, { query: ... }>` (see `src/media/media.controller.ts`).
- `authenticate` and `getAuthUser(res)` (`src/middleware/authenticate.ts`) handle auth. Put `authenticate` on the router, then call `getAuthUser(res)` in the controller to get `{ id, email }`.
- `readSessionToken`, `setSessionCookie` and `clearSessionCookie` (`src/middleware/authenticate.ts`) own the `session` cookie and its options.
- `hashToken` (`src/helpers/hash-token.ts`) gives the SHA-256 of a session token. The DB stores only the hash.

Errors:

- `errorHandler` (`src/middleware/error-handler.ts`) is the single error format. To send a 400, throw a `ZodError`. To send any other status, throw `createError(status, message)` from `http-errors`. Both become JSON: `{ message, errors? }`.

Media rules:

- `applyCompletionRule` (`src/media/completion-rule.ts`) is the single source of truth for `status`, `rating` and `completedAt`. Both `create` and `update` in `src/media/media.service.ts` call it, so route every change to these fields through it.
- `mediaSelect` (`src/media/media.service.ts`) is the response shape and leaves `userId` out. Scope every media query with `userId`, so another user's item gives 404.

Schemas:

- `src/media/media.schema.ts` has `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema` and `mediaIdParamsSchema`. The enum schemas are built from `generated/prisma/enums.ts`, so they follow `prisma/schema.prisma`.
- `src/auth/auth.schema.ts` has `registerSchema` and `loginSchema`.
- `src/config/env.ts` validates env vars through `env`. Read config from `env`, not from `process.env`.
- Derive input types with `z.infer` next to the schema.

## Checks

Run these from the repo root. All of them pass on the current code.

- `npm test` runs Vitest and Supertest against `test.db`. It recreates `test.db` on each run and leaves `dev.db` alone.
- `npm run lint`
- `npm run typecheck`
- `npm run format:check`

## Traps

- No build step. Node runs `.ts` directly through type stripping, and `tsconfig.json` sets `erasableSyntaxOnly`. Use only erasable TypeScript: no `enum`, no `namespace`, no constructor parameter properties. Relative imports end in `.ts`, and type-only imports use `import type`.
- `generated/` is gitignored and created by `prisma generate`. After a change to `prisma/schema.prisma`, the Prisma client and the enum schemas stay stale until you regenerate it. A schema change also needs a migration, so ask the user first.
- `npm run db:reset` wipes `dev.db` and reseeds it. Tests use a separate `test.db`, which `vitest.global-setup.ts` deletes and re-migrates on every run.
- `DATABASE_URL` is a relative path (`file:./dev.db`, `file:./test.db`), so run every command from the repo root.
- The domain rule in `applyCompletionRule` throws a `ZodError` on purpose, so that its error gets the 400 format.
- Body schemas are strict and reject unknown keys. `listMediaQuerySchema` is not strict, so unknown query params are ignored.
- The cookie gets the `secure` flag only when `NODE_ENV=production`. `.env.example` does not list `NODE_ENV`, and its default is `development`.
- The logger is silent when `NODE_ENV=test`, which Vitest sets, so test runs print no request logs.
