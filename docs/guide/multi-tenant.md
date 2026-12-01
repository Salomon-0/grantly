# Multi-tenant

A user can be an admin in one organisation and a plain user in another. Give the subject a map of tenant → roles:

```ts
const user = {
  id: "u1",
  roles: { acme: ["admin"], globex: ["user"], "*": ["support"] },
};

access.can(user, "org:manage", undefined, { tenant: "acme" }); // true
access.can(user, "org:manage", undefined, { tenant: "globex" }); // false
```

## Rules

| Subject `roles`          | Check                 | Roles used                         |
| ------------------------ | --------------------- | ---------------------------------- |
| `["admin"]` (flat)       | any / no tenant       | `admin` (flat roles are global)    |
| `{ acme: [...] }`        | `tenant: "acme"`      | `acme` roles + `"*"` roles         |
| `{ acme: [...] }`        | `tenant: "other"`     | `"*"` roles only                   |
| `{ acme: [...] }`        | no tenant             | `"*"` roles only                   |

There is **no implicit fallback** between tenants: roles in `acme` never leak into `globex`, and forgetting the
`tenant` option never widens access. The `"*"` key holds roles that apply everywhere (support staff, super-admins).

## In adapters

Each adapter accepts a `tenant` resolver, for example `tenant: (req) => req.params.orgId`.
See [NestJS](../adapters/nestjs), [Express](../adapters/express), [Fastify](../adapters/fastify).
