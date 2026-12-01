# Getting started

## Install

::: code-group

```bash [npm]
npm install grantly
```

```bash [pnpm]
pnpm add grantly
```

:::

Requires Node ≥ 18 and TypeScript ≥ 5.0 (for inferred types). Works in ESM and CommonJS.

## Define your access rules

```ts
import { defineAccess, owner } from "grantly";

export const access = defineAccess({
  resources: {
    post: ["read", "create", "update", "delete"],
    comment: ["read", "create", "delete"],
  },
  roles: {
    user: {
      allow: ["post:read", "post:create", { can: ["post:update", "post:delete"], when: owner("authorId") }],
    },
    manager: { extends: ["user"], allow: ["comment:*"] },
    admin: { extends: ["manager"], allow: ["*"] },
  },
});
```

`resources` is the single source of truth: every permission is `"resource:action"`, and every type
(permissions, wildcards, role names) is derived from it.

## Check permissions

```ts
const user = { id: "u1", roles: ["user"] };

access.can(user, "post:read"); // true
access.can(user, "post:update", { authorId: "u1" }); // true  (owner)
access.can(user, "post:update", { authorId: "u2" }); // false
access.assert(user, "comment:delete"); // throws ForbiddenError
```

A *subject* is any object with a `roles` property: a list of role names, or a map of tenant → role names
(see [multi-tenant](./multi-tenant)). Other properties (`id`, `teamId`…) are yours to use in ownership rules.

::: warning You authenticate, grantly authorizes
grantly trusts `subject.roles`. Derive them from a verified session or token, never from user input.
:::

## Next

- [Roles, inheritance & wildcards](./roles)
- Plug it into [NestJS](../adapters/nestjs), [Express](../adapters/express) or [Fastify](../adapters/fastify)
- Run the [examples](https://github.com/Salomon-0/grantly/tree/main/examples)
