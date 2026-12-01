# Roles, inheritance & wildcards

## Permissions

A permission is `"resource:action"`, built from the `resources` you declare. Names cannot be empty or contain `:` or `*`.

## Wildcards

| Pattern     | Meaning                                |
| ----------- | -------------------------------------- |
| `"post:*"`  | every action on `post`                 |
| `"*:read"`  | the `read` action on every resource    |
| `"*"`       | everything                             |

Wildcards are **expanded at definition time** against your declared resources. Two consequences:

- a pattern that matches nothing (`"*:fly"`) throws `UnknownPermissionError` right away, not at request time;
- checks are exact lookups, so wildcards cost nothing at runtime.

## Inheritance

```ts
roles: {
  user: { allow: ["post:read"] },
  manager: { extends: ["user"], allow: ["comment:*"] },
  admin: { extends: ["manager"], allow: ["*"] },
}
```

A role gets everything its parents have, including their [ownership rules](./ownership). Multiple parents and
diamond shapes work. `extends` only accepts roles you defined (checked by TypeScript, and at runtime).

### Cycles

`a → b → c → a` throws `CircularInheritanceError` when you call `defineAccess`, with the full path:

```
Circular role inheritance: a -> b -> c -> a
```

### Checking roles

```ts
access.hasRole(admin, "user"); // true: admin inherits manager inherits user
access.permissionsOf("manager"); // ["comment:create", …, "post:read", …] sorted and resolved
```

## Semantics

- A permission is granted if any of the subject's roles `allow`s it, **unless** a `deny` applies (see below).
- An unconditional rule always wins over a conditional one for the same permission.
- Unknown roles on a subject grant nothing.

## Deny

```ts
roles: {
  editor: { extends: ["user"], allow: ["post:*"], deny: ["post:delete"] },
  suspended: { deny: ["*"] },
}
```

**`deny` always wins.** It overrides a wildcard `allow` in the same role, an `allow` inherited or declared by a child role,
and any `allow` from the subject's other roles (a user who is both `editor` and `suspended` can do nothing).
There is no way to "un-deny", which keeps the rule easy to reason about.

A deny can be conditional:

```ts
locked: { allow: ["post:update"], deny: [{ can: "post:update", when: (user, post) => post.locked }] }
```

- it applies when its condition passes;
- when **no resource** is given it cannot be evaluated, so it applies anyway: grantly **fails closed**;
- `permissionsOf` excludes unconditionally denied permissions, and keeps conditionally denied ones.
