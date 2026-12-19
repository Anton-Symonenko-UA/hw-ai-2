# Spec: Sort the media list by rating

Roadmap task: "Sort the media list by rating".

## Goal

A user can ask the media list to put their items in rating order, so that their best or worst rated items come first. A client that does not ask gets the list exactly as today.

## Behaviour

The feature is done when all of these hold:

1. The list is in rating order only when the client sends `sort=rating` on `GET /media`. Without `sort`, the list keeps its current order: newest first.
2. `rating` is the only valid value of `sort`. A client cannot ask for the default order by name.
3. The client chooses the direction with `order`: `order=desc` is highest rating first, `order=asc` is lowest rating first. With `sort=rating` and no `order`, the list is highest rating first.
4. The values of `sort` and `order` are case-insensitive: `sort=RATING&order=ASC` is the same as `sort=rating&order=asc`.
5. Items without a rating come after all items with a rating, in both directions.
6. Items with the same rating, and items without a rating, are newest first. This order does not change with the direction.
7. The order follows only the `rating` value that the API returns for the item. The item's status does not affect its place.
8. Rating order works together with the `status` filter and with pagination. The list is filtered first, then put in order, then split into pages. `page`, `perPage`, `totalItems` and `totalPages` keep their current meaning.
9. Each of these returns 400 with a message that names the wrong parameter:
   - a value of `sort` other than `rating`, or a value of `order` other than `asc` or `desc`, in any letter case;
   - an empty value, such as `sort=` or `order=`;
   - `sort` or `order` sent more than once, even with the same value;
   - `order` without `sort`.
10. Every 400 from this feature uses the shared error format `{ message, errors? }`.
11. `docs/openapi.yaml` describes `sort`, `order` and their 400 responses for `GET /media`.
12. All current checks still pass: `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`.

## Edge cases

- With `status=planned` or `status=in_progress`, rating order returns 200, not an error. Today no such item has a rating, so the page is newest first.
- `sort`, `order` and `status` follow different case rules on purpose: `sort` and `order` are case-insensitive, while `status` stays case-sensitive, so `status=COMPLETED` still returns 400.
- A list where no item has a rating returns 200 and is newest first, in both directions.
- Each item appears on exactly one page in rating order, because items with equal ratings have a fixed order (behaviour 6).
- When PRD rule 8 is built, an item that left `completed` keeps its rating. That item takes its place among the rated items by that rating, whatever its status (behaviour 7).
- A page past the end of the list in rating order returns an empty list, not an error (PRD rule 14).
- Rating order covers only the user's own items (PRD rule 13).

## Out of scope

- Sorting by any other field, such as `title`, `createdAt` or `completedAt`.
- Sorting by several fields that the client chooses.
- The implementation of PRD rule 8.
- Filtering by type. It is a separate `ROADMAP.md` task.
- Any change to the `status` filter, including its letter case rule.
- Any change to the rating rules: the 1 to 5 range (PRD rule 2) and when a client can give a rating (PRD rules 3 to 8).

## Open questions

None. The product owner resolved them on 2026-12-19.
