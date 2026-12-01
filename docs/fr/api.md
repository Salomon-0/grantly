# API

La surface publique est volontairement réduite.

## `defineAccess(config)`

```ts
defineAccess({
  resources: { post: ["read", "update"] },
  roles: { user: { extends?: [...], allow?: [...], deny?: [...] } },
  types?: typed<{ subject: User; resources: { post: Post } }>(), // optionnel, uniquement des types
  onDecision?: (event) => void,
}): Access
```

Valide et compile la définition. Lève `CircularInheritanceError`, `UnknownRoleError`,
`UnknownPermissionError` ou `GrantlyError` (noms invalides).

Les **règles** de `allow` sont soit un motif sous forme de chaîne (`"post:read"`, `"post:*"`, `"*:read"`, `"*"`), soit
`{ can: motif | motif[], when: (subject, resource) => boolean }`.

## `Access`

| Membre | Description |
| ------ | ----------- |
| `can(subject, permission, resource?, { tenant }?)` | `boolean`. Les règles conditionnelles nécessitent `resource`. |
| `assert(subject, permission, resource?, { tenant }?)` | Lève `ForbiddenError` en cas de refus. |
| `explain(subject, permission, resource?, { tenant }?)` | Toutes les règles applicables et si elles correspondent, plus la décision. N'appelle pas `onDecision`. |
| `filter(subject, permission, { tenant }?)` | Un [`Filter`](./guide/filtering) indépendant de la base, qui sélectionne les ressources auxquelles le sujet a accès. |
| `hasRole(subject, role, { tenant }?)` | `true` si le sujet possède `role` ou un rôle qui en hérite. |
| `permissionsOf(role)` | Liste triée et entièrement résolue des permissions concrètes (conditionnelles incluses). |
| `roles` | Noms des rôles définis. |
| `permissions` | Toutes les permissions concrètes. |

## `typed<T>()`

Marqueur de types pour l'option `types` ; voir [TypeScript](./guide/typescript#sujet-et-ressources-types).

## `owner(field, subjectField = "id")`

Condition : `resource[field] === subject[subjectField]` (ne correspond jamais à `null` / `undefined`). Convertible en filtre.

## `where(fields)`

Conditions d'égalité sur la ressource : constantes, tableaux (l'une des valeurs) ou fonctions du sujet. Convertible en filtre. Voir les [filtres de requêtes](./guide/filtering).

## Sujet

```ts
interface SubjectLike {
  roles: readonly string[] | { [tenant: string]: readonly string[] };
}
```

## Adaptateurs

| Point d'entrée | Exports |
| -------------- | ------- |
| `grantly/nest` | `GrantlyModule`, `AccessGuard`, `Roles`, `Can`, `GRANTLY_ACCESS`, `GRANTLY_OPTIONS` |
| `grantly/express` | `requirePermission`, `requireRole` |
| `grantly/fastify` | `grantlyPlugin` (ajoute `can`, `hasRole`) |
| `grantly/prisma` | `toPrisma` |
| `grantly/drizzle` | `toDrizzle` |
| `grantly/matrix` | `permissionMatrix`, `matrixToMarkdown`, `assertMatrix` |

## Versionnage

grantly suit le [versionnage sémantique](https://semver.org/lang/fr/). Les versions sont gérées avec Changesets et publiées
sur npm avec provenance.
