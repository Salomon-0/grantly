# Drizzle

```ts
import { toDrizzle } from "grantly/drizzle";
```

Requires `drizzle-orm` (optional peer dependency).

```ts
const rows = await db
  .select()
  .from(posts)
  .where(toDrizzle(access.filter(user, "post:read"), posts));
```

`toDrizzle(filter, table)` maps each field name to the column of the same name in `table`
(a Drizzle table works; so does any `{ field: column }` object, if names differ).
It throws a clear error for a field with no column.

Combine with your own conditions using `and()`:

```ts
import { and, eq } from "drizzle-orm";

.where(and(eq(posts.orgId, orgId), toDrizzle(access.filter(user, "post:read", { tenant: orgId }), posts)))
```

| `Filter` | Drizzle |
| -------- | ------- |
| `all` | `undefined` (no restriction; `.where(undefined)` is valid) |
| `none` | `` sql`1 = 0` `` |
| `eq` | `eq(column, value)` |
| `in` | `inArray(column, values)` (empty list: `1 = 0`) |
| `and` / `or` / `not` | `and(...)` / `or(...)` / `not(...)` |

Values are always bound parameters, never concatenated into SQL.
See [query filters](../guide/filtering) for the rules and limits.
