import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { z } from "zod";
import { app } from "../app.ts";

const OPENAPI_PATH = join(import.meta.dirname, "../../docs/openapi.yaml");

// The docs pages are for people, not part of the API, so the description
// leaves them out.
const IGNORED_MOUNTS = new Set(["/docs"]);

const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

// The parts of Express's router internals (router 2.x) that the test reads.
// They are not a public API: if they change, parsing fails loudly.
const routeLayerSchema = z.looseObject({
  route: z
    .looseObject({
      path: z.string(),
      methods: z.record(z.string(), z.boolean()),
    })
    .optional(),
});
const appLayerSchema = z.looseObject({
  rawPath: z.unknown(),
  handle: z.unknown(),
});

// Routers are functions with a `stack` property, so read it directly.
// Other middleware, such as express.json(), has no stack.
function stackOf<T extends z.ZodType>(handle: unknown, layer: T): z.infer<T>[] {
  const stack: unknown =
    typeof handle === "function" ? Reflect.get(handle, "stack") : undefined;
  return z.array(layer).optional().parse(stack) ?? [];
}

const openApiSchema = z.looseObject({
  paths: z.record(z.string(), z.record(z.string(), z.unknown())),
});

function joinPath(mount: string, path: string): string {
  const base = mount === "/" ? "" : mount;
  const full = path === "/" && base !== "" ? base : `${base}${path}`;
  // OpenAPI writes path params as {id}, Express as :id.
  return full.replace(/:(\w+)/g, "{$1}");
}

function apiRoutes(): string[] {
  const routes: string[] = [];
  for (const layer of stackOf(app.router, appLayerSchema)) {
    const mount = layer.rawPath;
    if (typeof mount !== "string" || IGNORED_MOUNTS.has(mount)) {
      continue;
    }
    for (const { route } of stackOf(layer.handle, routeLayerSchema)) {
      if (route === undefined) {
        continue;
      }
      for (const [method, enabled] of Object.entries(route.methods)) {
        if (enabled) {
          routes.push(`${method.toUpperCase()} ${joinPath(mount, route.path)}`);
        }
      }
    }
  }
  return routes.sort();
}

function documentedRoutes(): string[] {
  const { paths } = openApiSchema.parse(
    parse(readFileSync(OPENAPI_PATH, "utf8")),
  );
  return Object.entries(paths)
    .flatMap(([path, operations]) =>
      Object.keys(operations)
        .filter((key) => HTTP_METHODS.has(key))
        .map((method) => `${method.toUpperCase()} ${path}`),
    )
    .sort();
}

describe("docs/openapi.yaml", () => {
  it("finds the API routes in the app", () => {
    expect(apiRoutes().length).toBeGreaterThan(0);
  });

  it("describes exactly the routes of the API", () => {
    expect(documentedRoutes()).toEqual(apiRoutes());
  });
});
