import { Bench } from "tinybench";
import { defineAccess, owner } from "../dist/index.js";

const opts = {
  resources: { post: ["read", "create", "update", "delete"], comment: ["read", "create", "delete"], user: ["read", "ban"] },
  roles: {
    user: { allow: ["post:read", "post:create", { can: ["post:update", "post:delete"], when: owner("authorId") }] },
    manager: { extends: ["user"], allow: ["comment:*", "user:read"] },
    admin: { extends: ["manager"], allow: ["*"] },
  },
};
const access = defineAccess(opts);
const audited = defineAccess({ ...opts, onDecision: () => {} });
const user = { id: "u1", roles: ["user"] };
const admin = { id: "u2", roles: ["admin"] };
const tenant = { id: "u3", roles: { acme: ["admin"], globex: ["user"] } };
const post = { authorId: "u1" };

const bench = new Bench({ time: 500 });
bench
  .add("can: direct permission", () => access.can(user, "post:read"))
  .add("can: inherited (admin -> user)", () => access.can(admin, "post:read"))
  .add("can: wildcard-expanded", () => access.can(admin, "user:ban"))
  .add("can: ownership rule", () => access.can(user, "post:update", post))
  .add("can: denied", () => access.can(user, "user:ban"))
  .add("can: multi-tenant", () => access.can(tenant, "user:ban", undefined, { tenant: "acme" }))
  .add("can: with audit hook", () => audited.can(user, "post:read"))
  .add("defineAccess: 3 roles / 9 permissions", () => defineAccess(opts));

await bench.run();
console.table(bench.tasks.map((t) => ({ task: t.name, "ops/sec": Math.round(t.result.throughput.mean).toLocaleString("en-US"), "ns/op": Math.round(t.result.latency.mean * 1e6) })));
