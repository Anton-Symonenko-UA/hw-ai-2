import { join } from "node:path";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";

const OPENAPI_PATH = join(import.meta.dirname, "../../docs/openapi.yaml");

// Public pages for people: no `authenticate`, and not part of the API
// description.
export const docsRouter = Router();

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.sendFile(OPENAPI_PATH);
});
// swagger-ui-express answers any `*/package.json` with a plain-text 404.
// Leave the router so that `notFound` sends the JSON error format.
docsRouter.use((req, _res, next) => {
  next(req.path.endsWith("/package.json") ? "router" : undefined);
});
// Swagger UI files come from node_modules, so the page needs no internet.
// Other paths fall through to `notFound`.
docsRouter.use(swaggerUi.serve);
docsRouter.get(
  "/",
  swaggerUi.setup(undefined, {
    // `validatorUrl: null` turns off the badge that calls validator.swagger.io.
    swaggerOptions: { url: "/docs/openapi.yaml", validatorUrl: null },
  }),
);
