# Errors

All errors extend `GrantlyError` and carry a stable `code`.

| Class | `code` | Thrown by | Extra fields |
| ----- | ------ | --------- | ------------ |
| `CircularInheritanceError` | `CIRCULAR_INHERITANCE` | `defineAccess` | `path: string[]` (e.g. `["a","b","a"]`) |
| `UnknownRoleError` | `UNKNOWN_ROLE` | `defineAccess` (`extends`), `permissionsOf` | `role` |
| `UnknownPermissionError` | `UNKNOWN_PERMISSION` | `defineAccess` | `permission` (the pattern) |
| `NotFilterableError` | `NOT_FILTERABLE` | `filter` | `permission`, `role` |
| `ForbiddenError` | `FORBIDDEN` | `assert` | `permission`, `tenant?` |
| `GrantlyError` | `GRANTLY_ERROR` | `defineAccess` (invalid resource/action names) | — |

Definition errors are thrown at startup, never while serving requests.

```ts
import { ForbiddenError } from "grantly";

try {
  access.assert(user, "post:delete", post);
} catch (e) {
  if (e instanceof ForbiddenError) return reply.code(403).send({ missing: e.permission });
  throw e;
}
```
