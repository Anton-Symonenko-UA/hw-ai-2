import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";

describe("/docs", () => {
  it("serves the Swagger UI page on GET /docs/", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
  });

  it("serves the Swagger UI assets", async () => {
    const res = await request(app).get("/docs/swagger-ui-bundle.js");

    expect(res.status).toBe(200);
  });

  it("turns off the online validator", async () => {
    const res = await request(app).get("/docs/swagger-ui-init.js");

    expect(res.status).toBe(200);
    expect(res.text).toContain('"validatorUrl": null');
  });

  it.each([
    ["GET", "/docs/nope"],
    ["POST", "/docs/x"],
    ["POST", "/docs/"],
    ["GET", "/docs/package.json"],
  ])("sends the JSON 404 for %s %s", async (method, path) => {
    const res = await request(app)[method === "GET" ? "get" : "post"](path);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });
});
