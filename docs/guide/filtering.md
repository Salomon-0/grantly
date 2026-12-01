# Query filters

`can()` checks **one** resource you already loaded. To **list** resources ("show me the posts I can read"),
you need the same rules as a database query. `access.filter()` does that.

```ts
import { defineAccess, owner, where } from "grantly";

const access = defineAccess({
  resources: { post: ["read", "update"] },
  roles: {
    user: {
      allow: [
        { can: "post:read", when: where({ status: "published" }) },
        { can: "post:update", when: owner("authorId") },
      ],
    },
    teamMember: { extends: ["user"], allow: [{ can: "post:read", when: where({ teamId: (user) => user.teamId }) }] },
  },
});

access.filter({ id: "u1", teamId: 7, roles: ["teamMember"] }, "post:read");
// { type: "or", filters: [ { type: "eq", field: "status", value: "published" },
//                          { type: "eq", field: "teamId", value: 7 } ] }
```

The result is a plain, serializable [`Filter`](#filter-shape). Convert it for your database:

- [Prisma](../adapters/prisma): `toPrisma(filter)`
- [Drizzle](../adapters/drizzle): `toDrizzle(filter, table)`

## `where()` and `owner()`

Only **declarative** conditions can become queries:

| Helper | Meaning |
| ------ | ------- |
| `owner("authorId")` | `resource.authorId === subject.id` |
| `where({ status: "published" })` | constant |
| `where({ status: ["draft", "review"] })` | any of (`IN`) |
| `where({ teamId: (user) => user.teamId })` | value taken from the subject |

Several fields are combined with AND. A value that is `null` or `undefined` never matches (so a user without an `id`
owns nothing), exactly like `owner()` in `can()`.

A **custom function** `when: (user, post) => …` still works with `can()`, but `filter()` throws `NotFilterableError`
(code `NOT_FILTERABLE`, with the role that declared it), because a function cannot be turned into a query.
It is not an error if the permission is already granted unconditionally by another role.

## How rules combine

For one subject and one permission:

```
allowed = (unconditional allow  ?  everything  :  OR of the allow conditions)
          AND NOT(each conditional deny)
```

An unconditional `deny` gives "nothing". `filter()` and `can()` always agree: grantly's tests check that the rows selected
by the filter are exactly those `can()` allows, over many subjects, permissions and rows.

## Multi-tenant

```ts
access.filter(user, "post:read", { tenant: "acme" });
```

Same tenant rules as `can()`. The filter does **not** add `WHERE org_id = …` for you: scope your table to the tenant yourself.

## Filter shape

```ts
type Filter =
  | { type: "all" }                                   // no restriction
  | { type: "none" }                                  // nothing
  | { type: "eq"; field: string; value: unknown }
  | { type: "in"; field: string; values: unknown[] }
  | { type: "and" | "or"; filters: Filter[] }
  | { type: "not"; filter: Filter };
```

Need another database (MongoDB, Kysely, SQL strings…)? Walk this small tree: `toPrisma` is about 20 lines.
