# Prisma

```ts
import { toPrisma } from "grantly/prisma";
```

No dependency on Prisma: `toPrisma` just returns a `where` object.

```ts
const where = toPrisma(access.filter(user, "post:read"));
const posts = await prisma.post.findMany({ where });
```

Combine with your own conditions (tenant, search…) using `AND`:

```ts
const posts = await prisma.post.findMany({
  where: { AND: [{ orgId }, toPrisma(access.filter(user, "post:read", { tenant: orgId }))] },
});
```

| `Filter` | Prisma |
| -------- | ------ |
| `all` | `{}` |
| `none` | `{ OR: [] }` (an empty `OR` matches nothing) |
| `eq` | `{ field: value }` |
| `in` | `{ field: { in: [...] } }` |
| `and` / `or` | `{ AND: [...] }` / `{ OR: [...] }` |
| `not` | `{ NOT: ... }` |

Field names in `where()` / `owner()` are used as Prisma field names: they must match your model.
See [query filters](../guide/filtering) for the rules and limits.
