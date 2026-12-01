import { describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  CircularInheritanceError,
  ForbiddenError,
  GrantlyError,
  UnknownPermissionError,
  UnknownRoleError,
  defineAccess,
  owner,
  type DecisionEvent,
  type Permission,
} from "../src/index";

const resources = {
  post: ["read", "create", "update", "delete"],
  comment: ["read", "create", "delete"],
  user: ["read", "ban"],
} as const;

const make = (onDecision?: (e: DecisionEvent) => void) =>
  defineAccess({
    resources,
    ...(onDecision ? { onDecision } : {}),
    roles: {
      user: {
        allow: ["post:read", "post:create", { can: ["post:update", "post:delete"], when: owner("authorId") }],
      },
      manager: { extends: ["user"], allow: ["comment:*", "user:read"] },
      admin: { extends: ["manager"], allow: ["*"] },
    },
  });

const post = { authorId: "u1" };

describe("basic checks", () => {
  const ac = make();
  it("grants direct permissions", () => {
    expect(ac.can({ id: "u1", roles: ["user"] }, "post:read")).toBe(true);
    expect(ac.can({ id: "u1", roles: ["user"] }, "user:ban")).toBe(false);
  });
  it("denies unknown roles and empty roles", () => {
    expect(ac.can({ roles: ["ghost"] }, "post:read")).toBe(false);
    expect(ac.can({ roles: [] }, "post:read")).toBe(false);
  });
  it("ignores prototype-ish role names", () => {
    expect(ac.can({ roles: ["__proto__", "constructor", "toString"] }, "post:read")).toBe(false);
  });
});

describe("inheritance", () => {
  const ac = make();
  it("inherits through the chain", () => {
    expect(ac.can({ roles: ["manager"] }, "post:read")).toBe(true);
    expect(ac.can({ roles: ["admin"] }, "post:read")).toBe(true);
    expect(ac.can({ roles: ["admin"] }, "user:read")).toBe(true);
    expect(ac.can({ roles: ["user"] }, "user:read")).toBe(false);
  });
  it("inherits conditional rules", () => {
    expect(ac.can({ id: "u1", roles: ["manager"] }, "post:update", post)).toBe(true);
    expect(ac.can({ id: "u2", roles: ["manager"] }, "post:update", post)).toBe(false);
  });
  it("supports diamond inheritance", () => {
    const d = defineAccess({
      resources,
      roles: {
        base: { allow: ["post:read"] },
        a: { extends: ["base"], allow: ["post:create"] },
        b: { extends: ["base"], allow: ["post:delete"] },
        top: { extends: ["a", "b"] },
      },
    });
    expect(d.permissionsOf("top")).toEqual(["post:create", "post:delete", "post:read"]);
  });
  it("throws on direct and indirect cycles with the path", () => {
    const run = (roles: any) => () => defineAccess({ resources, roles });
    expect(run({ a: { extends: ["a"] } })).toThrow(CircularInheritanceError);
    let caught: unknown;
    try {
      run({ a: { extends: ["b"] }, b: { extends: ["c"] }, c: { extends: ["a"] } })();
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(CircularInheritanceError);
    expect((caught as CircularInheritanceError).path).toEqual(["a", "b", "c", "a"]);
    expect((caught as GrantlyError).code).toBe("CIRCULAR_INHERITANCE");
  });
  it("throws on unknown parent role", () => {
    expect(() => defineAccess({ resources, roles: { a: { extends: ["nope"] } } as any })).toThrow(UnknownRoleError);
  });
});

describe("wildcards", () => {
  it("expands resource, action and global wildcards", () => {
    const ac = defineAccess({
      resources,
      roles: { r: { allow: ["comment:*"] }, a: { allow: ["*:read"] }, g: { allow: ["*"] } },
    });
    expect(ac.permissionsOf("r")).toEqual(["comment:create", "comment:delete", "comment:read"]);
    expect(ac.permissionsOf("a")).toEqual(["comment:read", "post:read", "user:read"]);
    expect(ac.permissionsOf("g")).toHaveLength(9);
  });
  it("rejects patterns matching nothing", () => {
    const bad = (p: string) => () => defineAccess({ resources, roles: { r: { allow: [p] } } as any });
    expect(bad("nope:*")).toThrow(UnknownPermissionError);
    expect(bad("*:fly")).toThrow(UnknownPermissionError);
    expect(bad("post:fly")).toThrow(UnknownPermissionError);
    expect(bad("post")).toThrow(UnknownPermissionError);
  });
  it("rejects reserved characters in definitions", () => {
    expect(() => defineAccess({ resources: { "a:b": ["x"] }, roles: {} })).toThrow(GrantlyError);
    expect(() => defineAccess({ resources: { a: ["*"] }, roles: {} })).toThrow(GrantlyError);
    expect(() => defineAccess({ resources: { a: [""] }, roles: {} })).toThrow(GrantlyError);
  });
  it("conditional wildcard applies the condition to every match", () => {
    const ac = defineAccess({ resources, roles: { r: { allow: [{ can: "post:*", when: owner("authorId") }] } } });
    expect(ac.can({ id: "u1", roles: ["r"] }, "post:delete", post)).toBe(true);
    expect(ac.can({ id: "u1", roles: ["r"] }, "post:delete")).toBe(false);
    expect(ac.can({ id: "u1", roles: ["r"] }, "comment:read", post)).toBe(false);
  });
  it("an unconditional rule beats a conditional one on the same permission", () => {
    const ac = defineAccess({
      resources,
      roles: {
        r: { allow: [{ can: "post:update", when: () => false }, "post:update", { can: "post:update", when: () => false }] },
      },
    });
    expect(ac.can({ roles: ["r"] }, "post:update")).toBe(true);
  });
  it("dedupes identical conditions", () => {
    const when = vi.fn(() => false);
    const ac = defineAccess({
      resources,
      roles: {
        a: { allow: [{ can: "post:update", when }] },
        b: { extends: ["a"], allow: [{ can: "post:update", when }] },
      },
    });
    ac.can({ roles: ["b"] }, "post:update", post);
    expect(when).toHaveBeenCalledTimes(1);
  });
});

describe("ownership", () => {
  const ac = make();
  it("requires the resource", () => {
    expect(ac.can({ id: "u1", roles: ["user"] }, "post:update")).toBe(false);
    expect(ac.can({ id: "u1", roles: ["user"] }, "post:update", null)).toBe(false);
  });
  it("matches owner only", () => {
    expect(ac.can({ id: "u1", roles: ["user"] }, "post:update", post)).toBe(true);
    expect(ac.can({ id: "u2", roles: ["user"] }, "post:update", post)).toBe(false);
  });
  it("never lets undefined === undefined grant access", () => {
    expect(ac.can({ roles: ["user"] }, "post:update", {})).toBe(false);
    expect(ac.can({ id: null, roles: ["user"] } as any, "post:update", { authorId: null })).toBe(false);
  });
  it("supports a custom subject field and custom functions", () => {
    const a = defineAccess({
      resources,
      roles: {
        r: {
          allow: [
            { can: "post:update", when: owner("ownerId", "uid") },
            { can: "post:delete", when: (u: any, p: any) => p.team === u.team },
          ],
        },
      },
    });
    expect(a.can({ uid: 7, roles: ["r"] } as any, "post:update", { ownerId: 7 })).toBe(true);
    expect(a.can({ team: "x", roles: ["r"] } as any, "post:delete", { team: "x" })).toBe(true);
    expect(a.can({ team: "x", roles: ["r"] } as any, "post:delete", { team: "y" })).toBe(false);
  });
  it("propagates errors thrown by conditions (fail closed)", () => {
    const a = defineAccess({
      resources,
      roles: {
        r: {
          allow: [
            {
              can: "post:update",
              when: () => {
                throw new Error("boom");
              },
            },
          ],
        },
      },
    });
    expect(() => a.can({ roles: ["r"] }, "post:update", post)).toThrow("boom");
  });
  it("checks every role of the subject", () => {
    expect(ac.can({ id: "u2", roles: ["user", "manager"] }, "comment:delete")).toBe(true);
  });
});

describe("multi-tenant", () => {
  const ac = make();
  const u = { id: "u1", roles: { acme: ["admin"], globex: ["user"] } };
  it("uses the roles of the requested tenant", () => {
    expect(ac.can(u, "user:ban", undefined, { tenant: "acme" })).toBe(true);
    expect(ac.can(u, "user:ban", undefined, { tenant: "globex" })).toBe(false);
  });
  it("denies without tenant or for unknown tenants (no implicit fallback)", () => {
    expect(ac.can(u, "post:read")).toBe(false);
    expect(ac.can(u, "post:read", undefined, { tenant: "initech" })).toBe(false);
  });
  it("applies global '*' roles everywhere, with or without tenant", () => {
    const s = { roles: { "*": ["manager"], globex: ["user"] } };
    expect(ac.can(s, "comment:delete")).toBe(true);
    expect(ac.can(s, "comment:delete", undefined, { tenant: "globex" })).toBe(true);
    expect(ac.can(s, "comment:delete", undefined, { tenant: "zzz" })).toBe(true);
  });
  it("is safe against prototype keys used as tenant", () => {
    expect(ac.can(u, "post:read", undefined, { tenant: "__proto__" })).toBe(false);
    expect(ac.can(u, "post:read", undefined, { tenant: "constructor" })).toBe(false);
  });
  it("flat roles apply to any tenant", () => {
    expect(ac.can({ roles: ["admin"] }, "user:ban", undefined, { tenant: "acme" })).toBe(true);
  });
});

describe("assert / permissionsOf / roles", () => {
  const ac = make();
  it("assert throws ForbiddenError with details", () => {
    expect(() => ac.assert({ roles: ["user"] }, "user:ban")).toThrow(ForbiddenError);
    let caught: ForbiddenError | undefined;
    try {
      ac.assert({ roles: { acme: ["user"] } }, "user:ban", undefined, { tenant: "acme" });
    } catch (e) {
      caught = e as ForbiddenError;
    }
    expect(caught?.code).toBe("FORBIDDEN");
    expect(caught?.permission).toBe("user:ban");
    expect(caught?.tenant).toBe("acme");
    expect(caught?.message).toContain('in "acme"');
    expect(() => ac.assert({ roles: ["admin"] }, "user:ban")).not.toThrow();
  });
  it("lists permissions and roles", () => {
    expect(ac.permissionsOf("user")).toEqual(["post:create", "post:delete", "post:read", "post:update"]);
    expect(ac.roles).toEqual(["user", "manager", "admin"]);
    expect(() => ac.permissionsOf("ghost" as any)).toThrow(UnknownRoleError);
  });
});

describe("audit hook", () => {
  it("reports every decision with its reason", () => {
    const events: DecisionEvent[] = [];
    const ac = make((e) => {
      events.push(e);
    });
    const u = { id: "u1", roles: ["manager"] };
    ac.can(u, "post:read");
    ac.can(u, "post:update", post);
    ac.can(u, "user:ban");
    ac.can({ roles: [] }, "post:read");
    ac.can({ roles: { acme: ["user"] } }, "post:read", undefined, { tenant: "acme" });
    expect(events.map((e) => [e.allowed, e.reason, e.role])).toEqual([
      [true, "unconditional", "manager"],
      [true, "condition", "manager"],
      [false, "no-rule", undefined],
      [false, "no-roles", undefined],
      [true, "unconditional", "user"],
    ]);
    expect(events[1]!.resource).toBe(post);
    expect(events[4]!.tenant).toBe("acme");
    expect("resource" in events[0]!).toBe(false);
  });
  it("never breaks a decision when the hook throws", () => {
    const ac = make(() => {
      throw new Error("audit down");
    });
    expect(ac.can({ roles: ["admin"] }, "user:ban")).toBe(true);
    expect(ac.can({ roles: ["user"] }, "user:ban")).toBe(false);
  });
  it("audits assert too", () => {
    const fn = vi.fn();
    const ac = make(fn);
    expect(() => ac.assert({ roles: ["user"] }, "user:ban")).toThrow();
    expect(fn).toHaveBeenCalledWith(expect.objectContaining({ allowed: false, permission: "user:ban" }));
  });
});

describe("types", () => {
  it("infers permissions and rejects unknown ones at compile time", () => {
    const ac = make();
    expectTypeOf<Permission<typeof resources>>().toEqualTypeOf<
      | "post:read"
      | "post:create"
      | "post:update"
      | "post:delete"
      | "comment:read"
      | "comment:create"
      | "comment:delete"
      | "user:read"
      | "user:ban"
    >();
    expectTypeOf(ac.can).parameter(1).toEqualTypeOf<Permission<typeof resources>>();
    expectTypeOf(ac.permissionsOf).parameter(0).toEqualTypeOf<"user" | "manager" | "admin">();
    // @ts-expect-error unknown permission
    expect(() => ac.can({ roles: [] }, "post:updat")).not.toThrow();
    // @ts-expect-error unknown action for the resource
    expect(() => ac.can({ roles: [] }, "user:delete")).not.toThrow();
    // @ts-expect-error unknown role in `extends`
    expect(() => defineAccess({ resources, roles: { a: { extends: ["b"] } } })).toThrow();
    // @ts-expect-error unknown permission in a rule
    expect(() => defineAccess({ resources, roles: { a: { allow: ["post:fly"] } } })).toThrow();
    // @ts-expect-error unknown wildcard action
    expect(() => defineAccess({ resources, roles: { a: { allow: ["*:fly"] } } })).toThrow();
    // @ts-expect-error unknown resource wildcard
    expect(() => defineAccess({ resources, roles: { a: { allow: ["nope:*"] } } })).toThrow();
  });
});

describe("hasRole", () => {
  const ac = make();
  it("honours inheritance and tenants", () => {
    expect(ac.hasRole({ roles: ["admin"] }, "user")).toBe(true);
    expect(ac.hasRole({ roles: ["admin"] }, "manager")).toBe(true);
    expect(ac.hasRole({ roles: ["user"] }, "manager")).toBe(false);
    expect(ac.hasRole({ roles: ["ghost"] }, "user")).toBe(false);
    expect(ac.hasRole({ roles: { acme: ["manager"] } }, "user", { tenant: "acme" })).toBe(true);
    expect(ac.hasRole({ roles: { acme: ["manager"] } }, "user", { tenant: "globex" })).toBe(false);
    expect(ac.hasRole({ roles: { acme: ["manager"] } }, "user")).toBe(false);
  });
});
