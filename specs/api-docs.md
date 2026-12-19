# Spec: API documentation

Roadmap task: "API documentation: an OpenAPI description in `docs/openapi.yaml` and a Swagger UI page; when an endpoint changes, update the description together with the code".

## Goal

A client of mediateka-api can learn every endpoint, its input and its responses from one description, and can try the API in a browser without `curl`. The description stays in step with the code.

## Behaviour

The feature is done when all of these hold:

1. `docs/openapi.yaml` describes every endpoint of the API: `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`, and `GET`, `POST`, `PATCH`, `DELETE` on `/media` and `/media/{id}`.
2. The description shows the API as it behaves today. Where the code and `PRD.md` disagree, the description follows the code.
3. The `PATCH /media/{id}` description has a note on PRD rule 8: today, an item that leaves `completed` loses its `rating` and `completedAt`; under the PRD, both fields will be kept. The note covers only the kept fields.
4. Each endpoint lists the status codes it can return, and only those, each with a short reason.
5. Each 400, 401 and 409 response has an example body in the shared error format `{ message, errors? }`.
6. The login and register responses show the `session` cookie and its attributes: httpOnly, SameSite=Lax, 7 days. Endpoints that need a session say that they need the `session` cookie.
7. The 500 response and the `Route not found` 404 are described once for the whole API, not per endpoint.
8. `GET /docs` redirects to `/docs/`, which shows a Swagger UI page for the description. The page works without internet access: the server serves every file it needs, and the page makes no requests to third parties (the online validator is off).
9. `GET /docs/openapi.yaml` returns the description file, so that a client can import it into an HTTP client.
10. Both `/docs` addresses work without a session and with every `NODE_ENV` value. They are not part of the description.
11. Any other method or path under `/docs`, including `/docs/package.json`, returns the `Route not found` 404 in the shared error format.
12. "Try it out" works on every endpoint and sends requests to the server that serves `/docs`, whatever its `PORT`.
13. `POST /auth/login` has an example body with the demo user: `demo@example.com` / `password123`.
14. After a user logs in through "Try it out", the next "Try it out" requests to `/media` run in that user's session. This is guaranteed in development; the description says so in one sentence.
15. `npm test` fails when an API route (method and path) has no entry in `docs/openapi.yaml`, and when `docs/openapi.yaml` has an entry with no API route.
16. `CLAUDE.md` tells agents to update `docs/openapi.yaml` in the same change as any endpoint change.
17. `README.md` has one line that says where to open the documentation.
18. All current checks still pass: `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`.

## Edge cases

- A "Try it out" request to `/media` or `/auth/me` before login, after logout, or after the session expired returns 401. A session lasts 7 days and is not renewed on use (PRD rule 19).
- A request for another user's item returns 404, not 403 (PRD rule 13). The description says 404 for this case.
- A page past the end of the list returns an empty list, not an error (PRD rule 14).
- A `rating` on an item that is not and does not become `completed` returns 400 (PRD rule 3).
- `POST /auth/register` with a taken email returns 409 "Email is already taken" (PRD rule 17).
- A failed login returns the same 401 "Invalid email or password" for an unknown email and for a wrong password (PRD rule 18).
- Under `NODE_ENV=production` the `session` cookie gets the `secure` flag, so a browser on plain `http://localhost` may not keep it, and login through "Try it out" may not hold. This is accepted.
- A change to request or response fields that keeps the method and path does not fail `npm test`. The person who changes the endpoint keeps those fields in step.

## Out of scope

- Any change to API behaviour, including the implementation of PRD rule 8.
- Sorting by rating and filtering by type from `ROADMAP.md`. Their tasks add them to the description.
- A description generated from the Zod schemas. The description is written by hand.
- A translation of the description. It is in English.
- API versioning.

## Open questions

None. The product owner resolved them on 2026-12-19.
