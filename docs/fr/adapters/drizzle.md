# Drizzle

```ts
import { toDrizzle } from "grantly/drizzle";
```

Nécessite `drizzle-orm` (dépendance pair optionnelle).

```ts
const rows = await db
  .select()
  .from(posts)
  .where(toDrizzle(access.filter(user, "post:read"), posts));
```

`toDrizzle(filter, table)` associe chaque nom de champ à la colonne du même nom dans `table`
(une table Drizzle convient ; tout objet `{ champ: colonne }` aussi, si les noms diffèrent).
Une erreur claire est levée pour un champ sans colonne.

Combinez avec vos propres conditions via `and()` :

```ts
import { and, eq } from "drizzle-orm";

.where(and(eq(posts.orgId, orgId), toDrizzle(access.filter(user, "post:read", { tenant: orgId }), posts)))
```

| `Filter` | Drizzle |
| -------- | ------- |
| `all` | `undefined` (aucune restriction ; `.where(undefined)` est valide) |
| `none` | `` sql`1 = 0` `` |
| `eq` | `eq(column, value)` |
| `in` | `inArray(column, values)` (liste vide : `1 = 0`) |
| `and` / `or` / `not` | `and(...)` / `or(...)` / `not(...)` |

Les valeurs sont toujours des paramètres liés, jamais concaténées dans le SQL.
Voir les [filtres de requêtes](../guide/filtering) pour les règles et les limites.
