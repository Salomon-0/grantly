# Explain

`can()` answers *yes* or *no*. `explain()` answers **why**, which is what you need when a user says "I can't edit this".

```ts
access.explain(user, "post:delete", post);
```

```ts
{
  allowed: false,
  permission: "post:delete",
  reason: "denied",            // "unconditional" | "condition" | "denied" | "no-rule" | "no-roles"
  roles: ["editor"],           // roles of the subject that were considered (after tenant resolution)
  rules: [
    { effect: "deny",  role: "editor", from: "editor", conditional: false, matched: true },
    { effect: "allow", role: "editor", from: "user",   conditional: true,  matched: false },
  ],
}
```

## Rules

| Field | Meaning |
| ----- | ------- |
| `effect` | `"allow"` or `"deny"` |
| `role` | the role of the subject that holds the rule |
| `from` | the role that **declared** it. Differs from `role` when it is inherited (`editor` inherits it from `user`) |
| `conditional` | the rule has a `when` condition |
| `matched` | the rule applies: unconditional, or its condition passed. A conditional `deny` with no resource always matches (fail closed) |

The decision follows the same logic as `can()`: denied if any `deny` matched, otherwise allowed if any `allow` matched.
A test in grantly's suite checks that `explain().allowed === can()` on a matrix of subjects, permissions and resources.

## Good to know

- `explain()` **does not call `onDecision`**: it is a debugging tool, not an access decision.
- It **runs every condition**, without short-circuiting, so you see them all. Keep conditions free of side effects.
- Do not expose the result to end users as-is: it reveals your role and rule structure.

```ts
// Support tooling: why was this request refused?
const why = access.explain(user, "post:update", post, { tenant: orgId });
if (!why.allowed) logger.warn({ reason: why.reason, rules: why.rules });
```
