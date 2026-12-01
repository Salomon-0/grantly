# Ownership rules

Some permissions depend on *which* resource is being touched: "edit **your own** posts".

```ts
import { owner } from "grantly";

user: {
  allow: [
    { can: "post:update", when: owner("authorId") }, // post.authorId === user.id
  ],
}

access.can(user, "post:update", post);
```

## `owner(field, subjectField = "id")`

Matches when `resource[field] === subject[subjectField]`. It never matches when either side is `null` or
`undefined`, so `undefined === undefined` can never grant access.

```ts
owner("ownerId", "uid"); // resource.ownerId === subject.uid
```

## Custom conditions

`when` is any synchronous `(subject, resource) => boolean`:

```ts
{ can: ["post:update", "post:delete"], when: (user, post) => post.teamId === user.teamId }
```

You can apply one condition to several permissions with an array or a wildcard (`can: "post:*"`).

## Rules to know

- **The resource is required.** `access.can(user, "post:update")` without a resource is `false` when only conditional rules apply.
- Conditions are **synchronous**. Load the resource first (in your controller or in the adapter's `resource` option, which may be async), then check.
- A condition that **throws** propagates the error: grantly fails closed instead of silently allowing.
- Conditions are inherited along with the rest of a role's rules.
