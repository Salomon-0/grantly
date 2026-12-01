<h1 align="center">grantly</h1>

<p align="center">
  Tiny, fully-typed roles &amp; permissions for Node.js.<br/>
  Inheritance · wildcards · ownership rules · multi-tenant · zero dependencies.
</p>

<p align="center">
  <strong>English</strong> · <a href="./README.fr.md">Français</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/grantly"><img alt="npm" src="https://img.shields.io/npm/v/grantly"></a>
  <img alt="core size" src="https://img.shields.io/badge/core-%3C%202%20KB%20gzip-brightgreen">
  <img alt="license" src="https://img.shields.io/npm/l/grantly">
</p>

## The problem

Authorization logic tends to end up scattered in `if (user.role === "admin" || post.authorId === user.id)` checks:
hard to audit, impossible to autocomplete, and a typo (`"post:updat"`) silently denies (or worse, allows) access.

**grantly** lets you declare roles and permissions once, and checks them with full type safety.
A permission that does not exist is a **compile-time error**.

## Get started in 5 lines

```bash
npm install grantly      # or: pnpm add grantly
```

```ts
import { defineAccess, owner } from "grantly";

const access = defineAccess({
  resources: { post: ["read", "update", "delete"] },
  roles: {
    user: { allow: ["post:read", { can: "post:update", when: owner("authorId") }] },
    admin: { extends: ["user"], allow: ["post:*"] },
  },
});

access.can({ id: "u1", roles: ["user"] }, "post:update", { authorId: "u1" }); // true
access.can({ id: "u2", roles: ["user"] }, "post:update", { authorId: "u1" }); // false
access.can({ id: "u2", roles: ["user"] }, "post:updat"); // ✗ compile error
```

## Features

- **Declarative** — resources, `"resource:action"` permissions, wildcards (`"post:*"`, `"*:read"`, `"*"`).
- **Inheritance** — `admin` extends `manager` extends `user`. Cycles are rejected at definition time, with the path.
- **Ownership** — `owner("authorId")` or any synchronous `(subject, resource) => boolean`.
- **Multi-tenant** — roles per organisation, plus optional global roles (`"*"`). No implicit fallback between tenants.
- **Inferred types** — autocomplete on permissions and role names; typos fail to compile. Optionally type your subject and resources too.
- **Adapters** — NestJS (`@Roles`, `@Can`, guard), Express, Fastify, as separate entry points.
- **Deny rules** — `deny` always wins, even over a wildcard or an inherited `allow`; conditional denies fail closed.
- **Query filters** — `access.filter()` turns the same rules into a Prisma / Drizzle `where` to list what a user may see.
- **Permission matrix** — a role × permission table for audits, plus `assertMatrix()` to lock it in tests.
- **Explain** — `access.explain()` tells you *why* a check passed or failed, rule by rule.
- **Audit hook** — one optional callback receives every decision, with the reason.
- **Fast & small** — core is ~2.4 KB gzip, no dependencies, ~10 M checks/s (wildcards and inheritance are resolved once, at definition time).

## Usage

### Roles, inheritance, wildcards

```ts
const access = defineAccess({
  resources: {
    post: ["read", "create", "update", "delete"],
    comment: ["read", "create", "delete"],
  },
  roles: {
    user: { allow: ["post:read", "post:create"] },
    manager: { extends: ["user"], allow: ["comment:*"] }, // all comment actions
    admin: { extends: ["manager"], allow: ["*"] }, // everything
  },
});
```

### Ownership

```ts
user: {
  allow: [
    { can: ["post:update", "post:delete"], when: owner("authorId") },           // post.authorId === user.id
    { can: "post:publish", when: (user, post) => post.teamId === user.teamId }, // or any function
  ],
}
access.can(user, "post:update", post); // the resource is required for conditional rules
```

### Multi-tenant

```ts
const user = { id: "u1", roles: { acme: ["admin"], globex: ["user"], "*": ["support"] } };
access.can(user, "org:manage", undefined, { tenant: "acme" }); // true  (admin in acme)
access.can(user, "org:manage", undefined, { tenant: "globex" }); // false (only user in globex)
```

Roles under `"*"` apply everywhere. A multi-tenant subject checked **without** a tenant only gets its `"*"` roles.

### Audit

```ts
defineAccess({
  /* … */
  onDecision: ({ subject, permission, allowed, reason, role, tenant }) => logger.info({ permission, allowed, reason }),
});
```

`reason` is `"unconditional" | "condition" | "no-rule" | "no-roles"`. A throwing hook never alters a decision.

### Deny

```ts
editor: { extends: ["user"], allow: ["post:*"], deny: ["post:delete"] },
suspended: { deny: ["*"] },
```

`deny` always wins: over a wildcard `allow`, over an inherited `allow`, and over any other role of the subject.
A deny with a condition (`{ can: "post:update", when: (u, post) => post.locked }`) applies when the condition passes,
and **fails closed** (denies) when no resource is given.

### Explain

```ts
access.explain(user, "post:delete", post);
// { allowed: false, reason: "denied", roles: ["editor"],
//   rules: [{ effect: "deny", role: "editor", from: "editor", conditional: false, matched: true }, …] }
```

Every rule that applies, which role declared it (`from`) and whether it matched. It does not call `onDecision`.

### Query filters (Prisma, Drizzle)

```ts
import { where, owner } from "grantly";
import { toPrisma } from "grantly/prisma"; // or toDrizzle from "grantly/drizzle"

// roles: { user: { allow: [{ can: "post:read", when: where({ status: "published" }) }, { can: "post:update", when: owner("authorId") }] } }
const posts = await prisma.post.findMany({ where: toPrisma(access.filter(user, "post:read")) });
```

The rows returned are exactly those `can()` allows. Only `owner()` / `where()` conditions can become queries;
custom functions throw `NotFilterableError` in `filter()` (they still work in `can()`).

### Permission matrix

```ts
import { assertMatrix, matrixToMarkdown, permissionMatrix } from "grantly/matrix";

writeFileSync("PERMISSIONS.md", matrixToMarkdown(permissionMatrix(access)));
assertMatrix(access, { user: { "post:delete": "conditional" }, admin: { "post:delete": "allow" } }); // in a test
```

### Typed subject and resources

```ts
import { defineAccess, typed } from "grantly";

const access = defineAccess({
  resources: { post: ["read", "update"] },
  types: typed<{ subject: User; resources: { post: Post } }>(), // type-only, no runtime cost
  roles: { member: { allow: [{ can: "post:update", when: (user, post: Post) => post.teamId === user.teamId }] } },
});

access.can(user, "post:update", post); // ✓
access.can(user, "post:update", { nope: 1 }); // ✗ not a Post
```

### Other API

```ts
access.assert(user, "post:delete", post); // throws ForbiddenError instead of returning false
access.hasRole(user, "manager"); // true for managers *and* admins (inheritance)
access.permissionsOf("manager"); // sorted, fully resolved list
```

## NestJS

```ts
// app.module.ts
@Module({
  imports: [GrantlyModule.forRoot({ access })], // subject defaults to request.user; registers the guard globally
})
export class AppModule {}

// posts.controller.ts
import { Can, Roles } from "grantly/nest";

@Controller("posts")
export class PostsController {
  @Put(":id")
  @Can("post:update", { resource: (req) => this.posts.findOne(req.params.id) }) // may be async
  update() {}

  @Get("stats")
  @Roles("manager") // admins pass too
  stats() {}
}
```

Responses: `401` without a subject, `403` when denied. Method-level decorators override class-level ones.
Peer dependencies (`@nestjs/common`, `@nestjs/core`, `reflect-metadata`) are optional and only needed for `grantly/nest`.

## Express

```ts
import { requirePermission, requireRole } from "grantly/express";

app.put(
  "/posts/:id",
  requirePermission(access, "post:update", {
    resource: (req) => db.posts.find(req.params.id), // may be async
    // subject: (req) => req.user (default), tenant: (req) => req.params.orgId
  }),
  handler,
);
app.get("/admin", requireRole(access, "admin"), handler);
```

## Fastify

```ts
import { grantlyPlugin } from "grantly/fastify";

await app.register(grantlyPlugin, { access });
app.put("/posts/:id", { preHandler: app.can("post:update", { resource: (req) => load(req) }) }, handler);
app.get("/admin", { preHandler: app.hasRole("admin") }, handler);
```

## How does it compare to CASL and Casbin?

Short version: grantly is **smaller and stricter about types**, and does **less**. Pick the tool that matches your needs.

|                                    | grantly                       | [CASL](https://casl.js.org)                  | [Casbin](https://casbin.org) (node-casbin)      |
| ---------------------------------- | ----------------------------- | -------------------------------------------- | ----------------------------------------------- |
| Model                              | RBAC + ownership + tenants    | Attribute-based abilities                    | Policy models (RBAC, ABAC, ACL…) via PERM files |
| Types: permission typos fail to compile | ✅ inferred from definition | Partial (you type subjects/actions yourself) | ❌ (policies are strings, evaluated at runtime) |
| `deny` / inverted rules (`cannot`) | ✅ (`deny`, always wins)      | ✅                                           | ✅                                              |
| Field-level permissions            | ❌                            | ✅                                           | ❌ (model it yourself)                          |
| Conditions                         | JS functions, `owner()`       | MongoDB-style queries or functions           | Expressions in the model                        |
| Filter DB queries (`accessibleBy`) | ✅ (Prisma, Drizzle; `owner()` / `where()` only) | ✅ (Prisma, Mongoose…)    | ❌                                              |
| Policies stored in a DB / hot reload | ❌ (code is the policy)     | You build it                                 | ✅ (storage adapters, watchers)                 |
| Async conditions                   | ❌                            | ❌ (sync)                                    | ✅ (async enforcer)                             |
| Multi-tenant                       | ✅ built in                   | You model it                                 | ✅ (domains)                                    |
| Dependencies                       | 0                             | a few                                        | several                                         |
| Framework helpers                  | NestJS, Express, Fastify      | Many community packages                      | Many community packages                         |

**Choose CASL** if you need field-level rules, richer MongoDB-style conditions, or ORMs grantly has no converter for.
**Choose Casbin** if policies must live in a database, change at runtime, or be shared with other languages.
**Choose grantly** if your rules live in code, are role-based with ownership and tenants, and you want the compiler on your side with minimal weight.

> Comparison reflects each project's documented features at the time of writing; check their docs for the latest.

## Compatibility

Node ≥ 18 · ESM and CJS · TypeScript ≥ 5.0 (uses `const` type parameters) · npm and pnpm.

## Docs, examples, contributing

- Documentation: see [`docs/`](./docs) (VitePress). Run `npm run docs:dev`.
- Runnable examples: [`examples/`](./examples) — `npm run example:basic | example:express | example:fastify | example:nest`.
- Benchmark: `npm run bench`.
- [CONTRIBUTING](./CONTRIBUTING.md) · [SECURITY](./SECURITY.md) · [MIT License](./LICENSE)
