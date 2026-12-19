# Spec: Filter the media list by type

Roadmap task: "Filter the media list by type".

## Goal

A user can ask the media list for items of one type only, such as only books or only games. A client that does not ask gets the list exactly as today.

## Behaviour

The feature is done when all of these hold:

1. The list holds only items of one type when the client sends `type` on `GET /media`. Without `type`, the list is the same as today.
2. The valid values of `type` are the item types: `book`, `movie`, `series`, `game`.
3. The value of `type` is case-insensitive: `type=BOOK` and `type=Book` are the same as `type=book`.
4. A client gives at most one type per request. `type` sent more than once, even with the same value, returns 400 with a message that names `type`.
5. A value of `type` that is not an item type, such as `type=podcast`, returns 400 with a message that names `type`. This holds in any letter case.
6. An empty value, `type=`, returns 400 with a message that names `type`. It does not mean "no filter".
7. The type filter works together with the `status` filter, with rating order (`sort`, `order`) and with pagination. With both filters, the list holds only items that match both, such as `type=book&status=completed` for completed books. The list is filtered first, then put in order, then split into pages. `totalItems` and `totalPages` count only the items that pass the filters.
8. Every 400 from this feature uses the shared error format `{ message, errors? }`.
9. `docs/openapi.yaml` describes `type` and its 400 responses for `GET /media`.
10. All current checks still pass: `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`.

## Edge cases

- `type` and `status` follow different case rules on purpose: `type` is case-insensitive, while `status` stays case-sensitive, so `status=COMPLETED` still returns 400.
- When no item matches the filters, for example when the user has no items of the requested type, the API returns 200 with an empty `items` list, `totalItems: 0` and `totalPages: 0`.
- A page past the end of the filtered list returns an empty list, not an error (PRD rule 14).
- The type filter covers only the user's own items (PRD rule 13).

## Out of scope

- Several types in one request.
- Filters on other fields, such as a search by `title` or a filter by `rating`.
- Any change to the `status` filter, including its letter case rule.
- A count of items per type, such as `{ book: 10, game: 3 }`.
- New item types beyond `book`, `movie`, `series`, `game`.
- The implementation of PRD rule 8.

## Open questions

None. The product owner resolved them on 2026-12-19.
