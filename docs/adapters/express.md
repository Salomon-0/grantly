# Express

```ts
import { requirePermission, requireRole } from "grantly/express";
```

No dependency on Express typings: the middleware is structurally typed.

## `requirePermission(access, permission, options?)`

```ts
app.put(
  "/posts/:id",
  requirePermission(access, "post:update", {
    resource: async (req) => db.posts.findById(req.params.id), // sync or async
    tenant: (req) => req.params.orgId, // optional
    // subject: (req) => req.session.user,  // default: req.user
  }),
  handler,
);
```

`permission` is type-checked against your definition.

## `requireRole(access, roles, options?)`

```ts
app.get("/admin", requireRole(access, "admin"), handler);
app.get("/team", requireRole(access, ["manager", "admin"], { tenant: (req) => req.params.orgId }), handler);
```

Passes when the subject holds one of the roles, directly or through inheritance.

## Responses

`401 { "error": "Unauthorized" }` without a subject, `403 { "error": "Forbidden" }` when denied.
Customize with `onDenied`:

```ts
requirePermission(access, "post:update", {
  onDenied: (req, res, next, status) => next(status === 401 ? new UnauthorizedError() : new ForbiddenError()),
});
```

Errors thrown by `subject`, `resource` or `tenant` resolvers are passed to `next(err)`.
