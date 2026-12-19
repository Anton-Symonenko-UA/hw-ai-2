import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  // Created oldest to newest: A5, B (no rating), C3, D1, E3, F (no rating).
  beforeEach(async () => {
    const items = [
      { title: "A5", status: "completed", rating: 5 },
      { title: "B", status: "planned" },
      { title: "C3", status: "completed", rating: 3 },
      { title: "D1", status: "completed", rating: 1 },
      { title: "E3", status: "completed", rating: 3 },
      { title: "F", status: "planned" },
    ];
    for (const item of items) {
      await agent.post("/media").send({ ...item, type: "book" });
    }
  });

  async function titles(query: string): Promise<string[]> {
    const res = await agent.get(`/media?${query}`);
    expect(res.status).toBe(200);
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  it("keeps the newest first order without sort", async () => {
    expect(await titles("")).toEqual(["F", "E3", "D1", "C3", "B", "A5"]);
  });

  it("puts the highest rating first by default and with order=desc", async () => {
    const expected = ["A5", "E3", "C3", "D1", "F", "B"];
    expect(await titles("sort=rating")).toEqual(expected);
    expect(await titles("sort=rating&order=desc")).toEqual(expected);
  });

  it("puts the lowest rating first with order=asc", async () => {
    expect(await titles("sort=rating&order=asc")).toEqual([
      "D1",
      "E3",
      "C3",
      "A5",
      "F",
      "B",
    ]);
  });

  it("accepts sort and order in any letter case", async () => {
    expect(await titles("sort=RATING&order=ASC")).toEqual(
      await titles("sort=rating&order=asc"),
    );
    expect(await titles("sort=Rating&order=Desc")).toEqual(
      await titles("sort=rating&order=desc"),
    );
  });

  it("works with the status filter and pagination", async () => {
    const res = await agent.get(
      "/media?status=completed&sort=rating&order=asc&page=2&perPage=3",
    );

    expect(res.body).toMatchObject({
      items: [{ title: "A5" }],
      page: 2,
      perPage: 3,
      totalItems: 4,
      totalPages: 2,
    });
  });

  it("puts every item on exactly one page", async () => {
    const pages = await Promise.all(
      [1, 2, 3].map((page) => titles(`sort=rating&perPage=2&page=${page}`)),
    );

    expect(pages.flat()).toEqual(await titles("sort=rating"));
  });

  it("returns newest first when no item has a rating", async () => {
    expect(await titles("status=planned&sort=rating&order=asc")).toEqual([
      "F",
      "B",
    ]);
    expect(await titles("status=planned&sort=rating&order=desc")).toEqual([
      "F",
      "B",
    ]);
  });

  it("returns an empty list for a page past the end", async () => {
    expect(await titles("sort=rating&page=99")).toEqual([]);
  });

  it("keeps status case-sensitive", async () => {
    const res = await agent.get("/media?status=COMPLETED&sort=rating");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.status");
  });

  it.each([
    ["sort=title", "sort"],
    ["sort=createdAt", "sort"],
    ["sort=", "sort"],
    ["sort=rating&sort=rating", "sort"],
    ["sort=rating&order=up", "order"],
    ["sort=rating&order=", "order"],
    ["sort=rating&order=asc&order=asc", "order"],
    ["order=asc", "order"],
  ])("rejects %s with 400 naming %s", async (query, param) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    const body = res.body as {
      message: string;
      errors: Record<string, string[]>;
    };
    expect(body.message.startsWith(`${param}: `)).toBe(true);
    expect(Object.keys(body.errors)).toEqual([param]);
    expect(body.errors[param]).toHaveLength(1);
  });
});

describe("GET /media filtered by type", () => {
  // Created oldest to newest.
  beforeEach(async () => {
    const items = [
      { title: "Book5", type: "book", status: "completed", rating: 5 },
      { title: "Movie", type: "movie" },
      { title: "Book2", type: "book", status: "completed", rating: 2 },
      { title: "Series", type: "series" },
      { title: "BookPlanned", type: "book" },
    ];
    for (const item of items) {
      await agent.post("/media").send(item);
    }
  });

  async function list(query: string) {
    const res = await agent.get(`/media?${query}`);
    expect(res.status).toBe(200);
    const body = res.body as {
      items: { title: string; type: string }[];
      totalItems: number;
      totalPages: number;
    };
    return { ...body, titles: body.items.map((item) => item.title) };
  }

  it("returns every item without type", async () => {
    expect((await list("")).titles).toEqual([
      "BookPlanned",
      "Series",
      "Book2",
      "Movie",
      "Book5",
    ]);
  });

  it.each([
    ["book", ["BookPlanned", "Book2", "Book5"]],
    ["movie", ["Movie"]],
    ["series", ["Series"]],
  ])("returns only items of type %s", async (type, titles) => {
    const body = await list(`type=${type}`);

    expect(body.titles).toEqual(titles);
    expect(body.items.every((item) => item.type === type)).toBe(true);
    expect(body.totalItems).toBe(titles.length);
  });

  it("accepts type in any letter case", async () => {
    const expected = (await list("type=book")).titles;

    expect((await list("type=BOOK")).titles).toEqual(expected);
    expect((await list("type=Book")).titles).toEqual(expected);
  });

  it("returns an empty list for a type without items", async () => {
    expect(await list("type=game")).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("works with the status filter", async () => {
    expect((await list("type=book&status=completed")).titles).toEqual([
      "Book2",
      "Book5",
    ]);
  });

  it("filters first, then sorts, then splits into pages", async () => {
    const body = await list("type=book&sort=rating&order=asc&perPage=1&page=2");

    expect(body.titles).toEqual(["Book5"]);
    expect(body.totalItems).toBe(3);
    expect(body.totalPages).toBe(3);
  });

  it("returns an empty list for a page past the end", async () => {
    expect(await list("type=book&perPage=2&page=3")).toMatchObject({
      items: [],
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("keeps status case-sensitive", async () => {
    const res = await agent.get("/media?type=book&status=COMPLETED");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.status");
  });

  it.each([
    "type=podcast",
    "type=PODCAST",
    "type=",
    "type=book&type=book",
    "type=book&type=game",
  ])("rejects %s with 400 naming type", async (query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    const body = res.body as {
      message: string;
      errors: Record<string, string[]>;
    };
    expect(body.message.startsWith("type: ")).toBe(true);
    expect(Object.keys(body.errors)).toEqual(["type"]);
    expect(body.errors["type"]).toHaveLength(1);
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("sorts only the user's own items by rating", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 4 });

    const res = await agent.get("/media?sort=rating");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("filters only the user's own items by type", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
    });
  });
});
