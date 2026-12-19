# Spec: API documentation

Roadmap task: "API documentation: an OpenAPI description in `docs/openapi.yaml` and a Swagger UI page; when an endpoint changes, update the description together with the code".

## Goal

A client of mediateka-api can learn every endpoint, its input and its responses from one description, and can try the API in a browser without `curl`. The description stays in step with the code.

## Behaviour

The feature is done when all of these hold:

1. `docs/openapi.yaml` describes every endpoint of the API: `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`, and `GET`, `POST`, `PATCH`, `DELETE` on `/media` and `/media/{id}`.
2. The description shows the API as it behaves today. Where the code and `PRD.md` disagree, the description follows the code.
3. The `PATCH /media/{id}` description has a note on PRD rule 8: today, an item that leaves `completed` loses its `rating` and `completedAt`; under the PRD, both fields will be kept.
4. Each endpoint lists the status codes it can return, and only those, each with a short reason.
5. Each 400, 401 and 409 response has an example body in the shared error format `{ message, errors? }`.
6. The 500 response and the `Route not found` 404 are described once for the whole API, not per endpoint.
7. `GET /docs` shows a Swagger UI page for the description.
8. `GET /docs/openapi.yaml` returns the description file, so that a client can import it into an HTTP client.
9. Both `/docs` addresses work without a session and with every `NODE_ENV` value.
10. "Try it out" works on every endpoint.
11. `POST /auth/login` has an example body with the demo user: `demo@example.com` / `password123`.
12. After a user logs in through "Try it out", the next "Try it out" requests to `/media` run in that user's session.
13. `npm test` fails when an API route (method and path) has no entry in `docs/openapi.yaml`, and when `docs/openapi.yaml` has an entry with no API route.
14. `CLAUDE.md` tells agents to update `docs/openapi.yaml` in the same change as any endpoint change.
15. `README.md` has one line that says where to open the documentation.
16. All current checks still pass: `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`.

## Edge cases

- A "Try it out" request to `/media` or `/auth/me` before login, after logout, or after the session expired returns 401. A session lasts 7 days and is not renewed on use (PRD rule 19).
- A request for another user's item returns 404, not 403 (PRD rule 13). The description says 404 for this case.
- A page past the end of the list returns an empty list, not an error (PRD rule 14).
- A `rating` on an item that is not and does not become `completed` returns 400 (PRD rule 3).
- `POST /auth/register` with a taken email returns 409 "Email is already taken" (PRD rule 17).
- A failed login returns the same 401 "Invalid email or password" for an unknown email and for a wrong password (PRD rule 18).
- A change to request or response fields that keeps the method and path does not fail `npm test`. The person who changes the endpoint keeps those fields in step.

## Out of scope

- Any change to API behaviour, including the implementation of PRD rule 8.
- Sorting by rating and filtering by type from `ROADMAP.md`. Their tasks add them to the description.
- A description generated from the Zod schemas. The description is written by hand.
- A translation of the description. It is in English.
- API versioning.

## Open questions

- Does `/docs` work without internet access, or may the page load its assets from the network?
- Under `NODE_ENV=production`, the `session` cookie gets the `secure` flag, so a browser on plain `http://localhost` may not keep it. Must "Try it out" with a session work in production mode, or only in development?
- Do "Try it out" requests go to the server that serves `/docs` whatever its `PORT`, or to one fixed address in the description?
- Does the description show the `session` cookie and its attributes (httpOnly, 7 days) on the login and register responses?
- Do `/docs` and `/docs/openapi.yaml` appear in the description, and does the route check in `npm test` count them?
- The rule 8 note cannot say yet how the API will treat a `rating` sent to an item that holds a kept rating, or a kept rating when an item becomes `completed` again. These are open questions in `PRD.md`. Does the note mention them, or only the kept fields?
