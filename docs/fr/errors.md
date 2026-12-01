# Erreurs

Toutes les erreurs étendent `GrantlyError` et portent un `code` stable.

| Classe | `code` | Levée par | Champs supplémentaires |
| ------ | ------ | --------- | ---------------------- |
| `CircularInheritanceError` | `CIRCULAR_INHERITANCE` | `defineAccess` | `path: string[]` (ex. `["a","b","a"]`) |
| `UnknownRoleError` | `UNKNOWN_ROLE` | `defineAccess` (`extends`), `permissionsOf` | `role` |
| `UnknownPermissionError` | `UNKNOWN_PERMISSION` | `defineAccess` | `permission` (le motif) |
| `NotFilterableError` | `NOT_FILTERABLE` | `filter` | `permission`, `role` |
| `ForbiddenError` | `FORBIDDEN` | `assert` | `permission`, `tenant?` |
| `GrantlyError` | `GRANTLY_ERROR` | `defineAccess` (noms de ressource/action invalides) | — |

Les erreurs de définition sont levées au démarrage, jamais pendant le traitement des requêtes.

```ts
import { ForbiddenError } from "grantly";

try {
  access.assert(user, "post:delete", post);
} catch (e) {
  if (e instanceof ForbiddenError) return reply.code(403).send({ missing: e.permission });
  throw e;
}
```
