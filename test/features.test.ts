import { describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  UnknownPermissionError,
  defineAccess,
  owner,
  typed,
  type DecisionEvent,
  type Explanation,
} from "../src/index";

const resources = {
  post: ["read", "update", "delete"],
  comment: ["read", "delete"],
} as const;

describe("deny rules", () => {
  const events: DecisionEvent[] = [];
  const ac = defineAccess({
    resources,
    onDecision: (e) => {
      events.push(e);
    },
    roles: {
      user: { allow: ["post:read", { can: ["post:update", "post:delete"], when: owner("authorId") }] },
      editor: { extends: ["user"], allow: ["post:*", "comment:*"], deny: ["post:delete"] },
      suspended: { deny: ["*"] },
      locked: { allow: ["post:update"], deny: [{ can: "post:update", when: (_u: any, p: any) => p.locked === true }] },
      trusting: { extends: ["editor"], allow: ["post:delete"] }, // cannot override an inherited deny
    },
  });

  it("deny wins over allow in the same role", () => {
    expect(ac.can({ roles: ["editor"] }, "post:update")).toBe(true);
    expect(ac.can({ roles: ["editor"] }, "post:delete")).toBe(false);
  });
  it("deny in one role wins over allow in another role of the subject", () => {
    expect(ac.can({ roles: ["editor", "suspended"] }, "post:read")).toBe(false);
    expect(ac.can({ roles: ["suspended", "editor"] }, "comment:read")).toBe(false);
  });
  it("an inherited deny cannot be overridden by a child allow", () => {
    expect(ac.can({ roles: ["trusting"] }, "post:delete")).toBe(false);
    expect(ac.can({ roles: ["trusting"] }, "post:update")).toBe(true);
  });
  it("deny wins over an ownership allow", () => {
    expect(ac.can({ id: "u1", roles: ["editor"] }, "post:delete", { authorId: "u1" })).toBe(false);
  });
  it("conditional deny applies only when its condition passes", () => {
    expect(ac.can({ roles: ["locked"] }, "post:update", { locked: false })).toBe(true);
    expect(ac.can({ roles: ["locked"] }, "post:update", { locked: true })).toBe(false);
  });
  it("conditional deny fails closed when there is no resource to evaluate", () => {
    expect(ac.can({ roles: ["locked"] }, "post:update")).toBe(false);
  });
  it("is reported by the audit hook", () => {
    events.length = 0;
    ac.can({ roles: ["editor"] }, "post:delete");
    expect(events[0]).toMatchObject({ allowed: false, reason: "denied", role: "editor" });
  });
  it("is scoped to the tenant's roles", () => {
    const u = { roles: { acme: ["suspended"], globex: ["editor"] } };
    expect(ac.can(u, "post:read", undefined, { tenant: "acme" })).toBe(false);
    expect(ac.can(u, "post:read", undefined, { tenant: "globex" })).toBe(true);
  });
  it("permissionsOf omits unconditionally denied permissions only", () => {
    expect(ac.permissionsOf("editor")).toEqual(["comment:delete", "comment:read", "post:read", "post:update"]);
    expect(ac.permissionsOf("locked")).toEqual(["post:update"]);
    expect(ac.permissionsOf("suspended")).toEqual([]);
  });
  it("validates deny patterns like allow patterns", () => {
    expect(() => defineAccess({ resources, roles: { r: { deny: ["post:fly"] } } as any })).toThrow(UnknownPermissionError);
  });
  it("does nothing special when no role denies anything", () => {
    const plain = defineAccess({ resources, roles: { r: { allow: ["post:read"] } } });
    expect(plain.can({ roles: ["r"] }, "post:read")).toBe(true);
  });
});

describe("explain()", () => {
  const onDecision = vi.fn();
  const when = vi.fn((u: any, p: any) => p.authorId === u.id);
  const ac = defineAccess({
    resources,
    onDecision,
    roles: {
      user: { allow: ["post:read", { can: "post:update", when }] },
      editor: { extends: ["user"], allow: ["comment:*"], deny: ["post:delete"] },
      admin: { extends: ["editor"], allow: ["*"] },
    },
  });

  it("reports an unconditional grant with its provenance (inheritance)", () => {
    const x = ac.explain({ roles: ["editor"] }, "post:read");
    expect(x).toMatchObject({ allowed: true, reason: "unconditional", permission: "post:read", roles: ["editor"] });
    expect(x.rules).toEqual([{ effect: "allow", role: "editor", from: "user", conditional: false, matched: true }]);
  });
  it("reports which conditions passed and failed", () => {
    const pass = ac.explain({ id: "u1", roles: ["user"] }, "post:update", { authorId: "u1" });
    expect(pass).toMatchObject({ allowed: true, reason: "condition" });
    expect(pass.rules[0]).toMatchObject({ conditional: true, matched: true });
    const fail = ac.explain({ id: "u2", roles: ["user"] }, "post:update", { authorId: "u1" });
    expect(fail).toMatchObject({ allowed: false, reason: "no-rule" });
    expect(fail.rules[0]).toMatchObject({ conditional: true, matched: false });
    const noRes = ac.explain({ id: "u1", roles: ["user"] }, "post:update");
    expect(noRes.rules[0]!.matched).toBe(false);
  });
  it("reports denies, including those that override a wildcard allow", () => {
    const x = ac.explain({ roles: ["admin"] }, "post:delete");
    expect(x).toMatchObject({ allowed: false, reason: "denied" });
    expect(x.rules.map((r) => [r.effect, r.from, r.matched])).toEqual([
      ["deny", "editor", true],
      ["allow", "admin", true],
    ]);
  });
  it("reports no-roles and no-rule", () => {
    expect(ac.explain({ roles: [] }, "post:read")).toMatchObject({ allowed: false, reason: "no-roles", rules: [] });
    expect(ac.explain({ roles: ["user"] }, "comment:delete")).toMatchObject({ allowed: false, reason: "no-rule" });
  });
  it("includes the tenant and resolves roles through it", () => {
    const x = ac.explain({ roles: { acme: ["admin"], globex: ["user"] } }, "comment:read", undefined, { tenant: "acme" });
    expect(x).toMatchObject({ allowed: true, tenant: "acme", roles: ["admin"] });
    expect("tenant" in ac.explain({ roles: ["user"] }, "post:read")).toBe(false);
  });
  it("is silent for the audit hook and runs every condition", () => {
    onDecision.mockClear();
    when.mockClear();
    ac.explain({ id: "u1", roles: ["user", "editor"] }, "post:update", { authorId: "u1" });
    expect(onDecision).not.toHaveBeenCalled();
    expect(when).toHaveBeenCalledTimes(2); // once per role of the subject that holds the rule
  });
  it("always agrees with can()", () => {
    const subjects = [{ roles: [] }, { id: "u1", roles: ["user"] }, { id: "u1", roles: ["editor"] }, { id: "u2", roles: ["admin"] }, { id: "u1", roles: ["user", "admin"] }];
    const perms = ["post:read", "post:update", "post:delete", "comment:read", "comment:delete"] as const;
    const res = [undefined, { authorId: "u1" }, { authorId: "zz" }];
    for (const s of subjects) for (const p of perms) for (const r of res) {
      const x: Explanation = ac.explain(s, p, r);
      expect(x.allowed, `${JSON.stringify(s)} ${p} ${JSON.stringify(r)}`).toBe(ac.can(s, p, r));
    }
  });
});

describe("typed subject and resources", () => {
  interface Post { id: string; authorId: string; teamId: string }
  interface User { id: string; teamId: string; roles: string[] }

  const ac = defineAccess({
    resources,
    types: typed<{ subject: User; resources: { post: Post } }>(),
    roles: {
      member: {
        allow: ["post:read", { can: "post:update", when: (user, post: Post) => post.teamId === user.teamId }, { can: "post:delete", when: owner<Post>("authorId") }],
      },
    },
  });
  const user: User = { id: "u1", teamId: "t1", roles: ["member"] };
  const post: Post = { id: "p1", authorId: "u1", teamId: "t1" };

  it("works at runtime like the untyped version", () => {
    expect(ac.can(user, "post:update", post)).toBe(true);
    expect(ac.can(user, "post:delete", { ...post, authorId: "x" })).toBe(false);
    expect(ac.can(user, "comment:read")).toBe(false);
  });

  it("checks the subject and resource types at compile time", () => {
    expectTypeOf(ac.can<User, "post:update">).parameter(2).toEqualTypeOf<Post | undefined>();
    // @ts-expect-error the resource must be a Post
    expect(ac.can(user, "post:update", { nope: 1 })).toBe(false);
    // @ts-expect-error the subject must be a User
    expect(ac.can({ roles: ["member"] }, "post:read")).toBe(true);
    // resources without a declared type stay open
    expect(ac.can(user, "comment:read", { anything: true })).toBe(false);
    // @ts-expect-error unknown field in owner<Post>
    expect(() => owner<Post>("authorid")).not.toThrow();
  });
});
