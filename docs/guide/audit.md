# Audit hook

Pass `onDecision` to be notified of every decision (`can`, `assert`, and the adapters, which call `can`).

```ts
const access = defineAccess({
  resources,
  roles,
  onDecision(e) {
    logger.info({
      who: e.subject.id,
      permission: e.permission,
      allowed: e.allowed,
      reason: e.reason,
      grantedBy: e.role,
      tenant: e.tenant,
    });
  },
});
```

## Event

| Field        | Description                                                                 |
| ------------ | --------------------------------------------------------------------------- |
| `subject`    | the subject that was checked                                                |
| `permission` | e.g. `"post:update"`                                                        |
| `resource`   | the resource passed to `can` (omitted when none)                            |
| `tenant`     | the tenant passed to `can` (omitted when none)                              |
| `allowed`    | the decision                                                                |
| `role`       | the role that granted access, or the one whose `deny` applied                            |
| `reason`     | `"unconditional"`, `"condition"`, `"denied"` (a `deny` rule applied), `"no-rule"` (denied, nothing allows it) or `"no-roles"` (denied, no roles apply) |

## Guarantees

- The hook is synchronous and optional; without it there is no overhead.
- An exception thrown by the hook is swallowed: **auditing can never change an authorization decision**.
  Handle your own errors (and async work) inside the hook.
- Be careful with `subject` and `resource`: they may contain personal data you should not log as-is.
