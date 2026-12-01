# API

The public surface is intentionally small.

## `defineAccess(config)`

```ts
defineAccess({
  resources: { post: ["read", "update"] },
  roles: { user: { extends?: [...], allow?: [...], deny?: [...] } },
  types?: typed<{ subject: User; resources: { post: Post } }>(), // optional, type-only
  onDecision?: (event) => void,
}): Access
```

Validates and compiles the definition. Throws `CircularInheritanceError`, `UnknownRoleError`,
`UnknownPermissionError` or `GrantlyError` (invalid names).

**Rules** in `allow` are either a pattern string (`"post:read"`, `"post:*"`, `"*:read"`, `"*"`) or
`{ can: pattern | pattern[], when: (subject, resource) => boolean }`.

## `Access`

| Member | Description |
| ------ | ----------- |
| `can(subject, permission, resource?, { tenant }?)` | `boolean`. Conditional rules need `resource`. |
| `assert(subject, permission, resource?, { tenant }?)` | Throws `ForbiddenError` when denied. |
| `explain(subject, permission, resource?, { tenant }?)` | Every rule that applies and whether it matched, plus the decision. Does not call `onDecision`. |
| `filter(subject, permission, { tenant }?)` | A database-agnostic [`Filter`](./guide/filtering) selecting the resources the subject may access. |
| `hasRole(subject, role, { tenant }?)` | `true` if the subject holds `role` or a role inheriting it. |
| `permissionsOf(role)` | Sorted, fully resolved list of concrete permissions (conditional ones included). |
| `roles` | Defined role names. |
| `permissions` | Every concrete permission. |

## `typed<T>()`

Type-only marker for the `types` option; see [TypeScript](./guide/typescript#typed-subject-and-resources).

## `owner(field, subjectField = "id")`

Condition: `resource[field] === subject[subjectField]` (never matches `null` / `undefined`). Filterable.

## `where(fields)`

Equality conditions on the resource: constants, arrays (any of) or functions of the subject. Filterable. See [query filters](./guide/filtering).

## Subject

```ts
interface SubjectLike {
  roles: readonly string[] | { [tenant: string]: readonly string[] };
}
```

## Adapters

| Entry point | Exports |
| ----------- | ------- |
| `grantly/nest` | `GrantlyModule`, `AccessGuard`, `Roles`, `Can`, `GRANTLY_ACCESS`, `GRANTLY_OPTIONS` |
| `grantly/express` | `requirePermission`, `requireRole` |
| `grantly/fastify` | `grantlyPlugin` (decorates `can`, `hasRole`) |
| `grantly/prisma` | `toPrisma` |
| `grantly/drizzle` | `toDrizzle` |
| `grantly/matrix` | `permissionMatrix`, `matrixToMarkdown`, `assertMatrix` |

## Versioning

grantly follows [semantic versioning](https://semver.org). Releases are managed with Changesets and published
to npm with provenance.
