// Shared by the examples: one access definition.
import { defineAccess, owner } from "grantly";

export const access = defineAccess({
  resources: {
    post: ["read", "create", "update", "delete"],
    comment: ["read", "create", "delete"],
    org: ["manage"],
  },
  roles: {
    user: {
      allow: [
        "post:read",
        "post:create",
        // ownership rule: only the author can edit / delete
        { can: ["post:update", "post:delete"], when: owner("authorId") },
      ],
    },
    manager: { extends: ["user"], allow: ["comment:*"] },
    admin: { extends: ["manager"], allow: ["*"] },
    // deny always wins, even over a wildcard allow
    suspended: { deny: ["*"] },
  },
  // optional audit hook: called on every decision
  onDecision: (e) => console.log(`  [audit] ${e.permission} -> ${e.allowed ? "ALLOW" : "DENY"} (${e.reason})`),
});
