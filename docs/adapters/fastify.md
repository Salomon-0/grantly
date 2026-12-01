# Fastify

```ts
import { grantlyPlugin } from "grantly/fastify";
```

Requires `fastify` ≥ 4 (optional peer dependency).

## Register

```ts
await app.register(grantlyPlugin, {
  access,
  // subject: (req) => req.user,          // default
  // tenant: (req) => req.params.orgId,   // default tenant for every check
});
```

The plugin is not encapsulated (like `fastify-plugin`), so `app.can` and `app.hasRole` are available in every route.

## Pre-handlers

```ts
app.put(
  "/posts/:id",
  { preHandler: app.can("post:update", { resource: async (req) => load(req) }) },
  handler,
);

app.get("/admin", { preHandler: app.hasRole("admin") }, handler);
app.get("/team", { preHandler: app.hasRole(["manager", "admin"], { tenant: (req) => req.params.orgId }) }, handler);
```

## Responses

`401 { "error": "Unauthorized" }` without a subject, `403 { "error": "Forbidden" }` when denied.

::: tip Authenticate first
Populate `req.user` in an earlier hook (for example `onRequest` with `@fastify/jwt`), or pass your own `subject` resolver.
:::
