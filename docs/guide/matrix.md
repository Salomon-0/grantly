# Permission matrix

A role × permission table that shows, at a glance, **who can do what**: for audits, code review and documentation.

```ts
import { matrixToMarkdown, permissionMatrix } from "grantly/matrix";

console.log(matrixToMarkdown(permissionMatrix(access)));
```

| Permission | user | editor | admin |
| --- | :---: | :---: | :---: |
| `post:read` | 🔶 | ✅ | ✅ |
| `post:update` | 🔶 | 🔶 | ✅ |
| `post:delete` | 🔶 | 🔶 | ✅ |

✅ allowed · 🔶 conditional (ownership, …) · ⛔ denied · – not granted

The cells come from [`explain`](./explain), so they reflect inheritance, wildcards and `deny` exactly. A role that is allowed
but may be hit by a conditional `deny` shows as 🔶.

## Commit it

Generate it in a script and commit `PERMISSIONS.md`: every pull request that changes access shows up as a readable diff.

```ts
// scripts/permissions.ts, run with tsx
import { writeFileSync } from "node:fs";
import { matrixToMarkdown, permissionMatrix } from "grantly/matrix";
import { access } from "../src/access";

writeFileSync("PERMISSIONS.md", matrixToMarkdown(permissionMatrix(access)) + "\n");
```

## Lock it in a test

`assertMatrix` fails the test, with every difference listed, if a change gives (or removes) a right by accident:

```ts
import { assertMatrix } from "grantly/matrix";

it("permissions are what we expect", () => {
  assertMatrix(access, {
    user: { "post:read": "allow", "post:delete": "conditional", "user:ban": "none" },
    admin: { "user:ban": "allow" },
    suspended: { "post:read": "denied" },
  });
});
```

```
Permission matrix mismatch:
  user × post:delete: expected "none", got "conditional"
```

Only the cells you list are checked. Cell values: `"allow"`, `"conditional"`, `"denied"`, `"none"`.

## Programmatic use

`permissionMatrix(access)` returns `{ roles, permissions, cells }` where `cells[role][permission]` is a cell value,
so you can render it as HTML, CSV or in an admin screen.
