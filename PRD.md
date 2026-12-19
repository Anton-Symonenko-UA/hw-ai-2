# mediateka-api: product requirements

## Product

mediateka-api is a REST API where one person keeps a personal list of books, movies, series and games, and tracks what they plan, are working through, and have finished. It is a learning project that runs only locally. There is no frontend: clients use `curl` or any HTTP client.

## Users

- **A registered user** owns a private list. A user sees and changes only their own items.
- **Demo user:** `demo@example.com` / `password123`, with 44 seeded items.

## Features

- **Accounts:** register, log in, log out, and get the current user. A session lives in an httpOnly `session` cookie and lasts 7 days.
- **Media items:** create, read, update and delete items. Each item has a title, a type (`book`, `movie`, `series`, `game`), a status (`planned`, `in_progress`, `completed`), an optional rating and a completion date.
- **List:** a paginated list, newest first, with an optional status filter.

## Business rules

Rules marked **(confirmed)** were confirmed by the product owner on 2026-12-19. Rules marked **(from code)** describe current behaviour that no one has reviewed as product policy.

### Status, rating, completion date

1. A new item has the status `planned` unless the client gives another one. (from code)
2. A rating is an integer from 1 to 5. (from code)
3. A client can give a rating only when the item is or becomes `completed`. Otherwise the API returns 400. (from code)
4. A rating is optional when an item becomes `completed`. (confirmed)
5. `completedAt` is set only by the server, to the moment the item becomes `completed`. A client cannot send it. (confirmed)
6. While an item stays `completed`, its `completedAt` does not change, and its rating stays unless the client sends a new one. (from code)
7. A rating cannot be cleared on a `completed` item. A client can only replace it with another value from 1 to 5. (confirmed)
8. When an item leaves `completed`, its `rating` and `completedAt` are **kept** and the API returns them as they are. (confirmed) **Not implemented:** the code clears both fields today.
9. When an item becomes `completed` again, `completedAt` gets the new time. (confirmed)
10. Any status can change to any other status. (from code)

### Items

11. A title is 1 to 100 characters after the server trims spaces. (from code)
12. A user can have several items with the same title, of the same type or of different types. (confirmed)
13. A request for another user's item returns 404, not 403. (from code)
14. A page holds 1 to 100 items, 20 by default. A page past the end returns an empty list. (from code)

### Accounts

15. Emails are case-insensitive: the server stores them in lowercase. (from code)
16. A password has at least 8 characters. (from code)
17. Register with an email that is already taken returns 409 "Email is already taken". This shows that the email exists, and that is acceptable. (confirmed)
18. A failed login returns the same 401 "Invalid email or password" for an unknown email and for a wrong password, and takes the same time in both cases. (from code)
19. A session expires 7 days after login or registration. It is not renewed on use. (from code)

## Open questions

- Under rule 8, a `planned` or `in_progress` item can hold a kept rating. Does a `PATCH` with a `rating` on such an item still return 400 (rule 3)?
- When an item becomes `completed` again without a new rating, is the kept rating kept, or cleared?
