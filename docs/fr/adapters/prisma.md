# Prisma

```ts
import { toPrisma } from "grantly/prisma";
```

Aucune dépendance à Prisma : `toPrisma` renvoie simplement un objet `where`.

```ts
const where = toPrisma(access.filter(user, "post:read"));
const posts = await prisma.post.findMany({ where });
```

Combinez avec vos propres conditions (tenant, recherche…) via `AND` :

```ts
const posts = await prisma.post.findMany({
  where: { AND: [{ orgId }, toPrisma(access.filter(user, "post:read", { tenant: orgId }))] },
});
```

| `Filter` | Prisma |
| -------- | ------ |
| `all` | `{}` |
| `none` | `{ OR: [] }` (un `OR` vide ne renvoie rien) |
| `eq` | `{ field: value }` |
| `in` | `{ field: { in: [...] } }` |
| `and` / `or` | `{ AND: [...] }` / `{ OR: [...] }` |
| `not` | `{ NOT: ... }` |

Les noms de champs de `where()` / `owner()` sont utilisés comme noms de champs Prisma : ils doivent correspondre à votre modèle.
Voir les [filtres de requêtes](../guide/filtering) pour les règles et les limites.
