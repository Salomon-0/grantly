# TypeScript

Everything is inferred from the object you pass to `defineAccess`. Requires TypeScript ≥ 5.0.

```ts
const access = defineAccess({
  resources: { post: ["read", "update"], user: ["ban"] },
  roles: { user: { allow: ["post:read"] }, admin: { extends: ["user"], allow: ["*"] } },
});

access.can(u, "post:update"); // ✓ autocompletes "post:read" | "post:update" | "user:ban"
access.can(u, "post:updat"); // ✗ Argument of type '"post:updat"' is not assignable…
access.can(u, "user:read"); // ✗ "read" is not an action of "user"
access.permissionsOf("admn"); // ✗ role does not exist

defineAccess({ resources, roles: { a: { extends: ["b"] } } }); // ✗ unknown role "b"
defineAccess({ resources, roles: { a: { allow: ["post:fly"] } } }); // ✗ unknown permission
defineAccess({ resources, roles: { a: { allow: ["*:fly"] } } }); // ✗ unknown wildcard
```

## Exported types

```ts
import type { Permission, Pattern, SubjectLike, Access, DecisionEvent } from "grantly";

type P = Permission<typeof resources>; // "post:read" | "post:update" | "user:ban"
```

::: tip
Use `as const` on shared `resources` objects declared outside the call, so action lists stay literal types.
Inline objects are inferred as `const` automatically.
:::

## Plain JavaScript

Types are compile-time only, so grantly **also validates at runtime**: unknown roles, unknown permissions and
circular inheritance throw when `defineAccess` runs.

## Typed subject and resources

By default `can` accepts any subject with `roles`, and any resource. Declare your own types with `types: typed<…>()`
(type-only: nothing is added at runtime):

```ts
import { defineAccess, owner, typed } from "grantly";

interface User { id: string; teamId: string; roles: string[] }
interface Post { id: string; authorId: string; teamId: string }

const access = defineAccess({
  resources: { post: ["read", "update", "delete"], comment: ["read"] },
  types: typed<{ subject: User; resources: { post: Post } }>(),
  roles: {
    member: {
      allow: [
        "post:read",
        { can: "post:update", when: (user, post: Post) => post.teamId === user.teamId }, // `user` is a User
        { can: "post:delete", when: owner<Post>("authorId") }, // field name checked
      ],
    },
  },
});

access.can(user, "post:update", post); // ✓
access.can(user, "post:update", { nope: 1 }); // ✗ not a Post
access.can({ roles: ["member"] }, "post:read"); // ✗ not a User
access.can(user, "comment:read", anything); // ✓ comment has no declared type, so it stays open
```

- the resource is typed **per permission**: `"post:*"` checks take a `Post`;
- in `when`, `user` is typed from `subject`, and you annotate the resource yourself (`post: Post`);
- `owner<Post>("authorId")` rejects a field that does not exist on `Post`.
