import { describe, expect, it } from "vitest";
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core";
import { NotFilterableError, defineAccess, owner, where, type Filter } from "../src/index";
import { toPrisma } from "../src/prisma";
import { toDrizzle } from "../src/drizzle";
import { assertMatrix, matrixToMarkdown, permissionMatrix } from "../src/matrix";

const resources = { post: ["read", "update", "delete", "publish"], comment: ["read"] } as const;

const access = defineAccess({
  resources,
  roles: {
    user: {
      allow: [
        { can: "post:read", when: where({ status: "published" }) },
        { can: ["post:update", "post:delete"], when: owner("authorId") },
      ],
    },
    teamMember: {
      extends: ["user"],
      allow: [{ can: "post:read", when: where({ teamId: (u: any) => u.teamId, status: ["draft", "review"] }) }],
    },
    editor: { extends: ["user"], allow: ["post:read", "post:update"], deny: [{ can: "post:update", when: where({ locked: true }) }] },
    admin: { allow: ["*"] },
    banned: { deny: ["*"] },
    custom: { allow: [{ can: "post:publish", when: (_u: any, p: any) => p.ok }] },
  },
});

/** Reference evaluator: does `item` satisfy `filter`? */
const evalFilter = (f: Filter, item: any): boolean => {
  switch (f.type) {
    case "all":
      return true;
    case "none":
      return false;
    case "eq":
      return item[f.field] === f.value;
    case "in":
      return f.values.includes(item[f.field]);
    case "and":
      return f.filters.every((x) => evalFilter(x, item));
    case "or":
      return f.filters.some((x) => evalFilter(x, item));
    case "not":
      return !evalFilter(f.filter, item);
  }
};

describe("where()", () => {
  const cond = where({ teamId: (u: any) => u.teamId, status: ["a", "b"], kind: "x" });
  it("matches constants, arrays and subject-derived values", () => {
    expect(cond({ teamId: 1 }, { teamId: 1, status: "a", kind: "x" })).toBe(true);
    expect(cond({ teamId: 1 }, { teamId: 1, status: "z", kind: "x" })).toBe(false);
    expect(cond({ teamId: 2 }, { teamId: 1, status: "a", kind: "x" })).toBe(false);
  });
  it("never matches when an expected value is null / undefined", () => {
    expect(cond({}, { status: "a", kind: "x" })).toBe(false);
    expect(cond({ teamId: null }, { teamId: null, status: "a", kind: "x" })).toBe(false);
    expect(cond.filter!({ teamId: undefined })).toEqual({ type: "none" });
  });
  it("owner() is where() on the subject id, with filter support", () => {
    expect(owner("authorId").filter!({ id: "u1" })).toEqual({ type: "eq", field: "authorId", value: "u1" });
    expect(owner("authorId").filter!({})).toEqual({ type: "none" });
    expect(owner("ownerId", "uid").filter!({ uid: 7 })).toEqual({ type: "eq", field: "ownerId", value: 7 });
  });
});

describe("access.filter()", () => {
  it("unconditional permission -> all, no permission -> none", () => {
    expect(access.filter({ roles: ["admin"] }, "post:read")).toEqual({ type: "all" });
    expect(access.filter({ roles: ["user"] }, "comment:read")).toEqual({ type: "none" });
    expect(access.filter({ roles: [] }, "post:read")).toEqual({ type: "none" });
  });
  it("conditional permission -> a condition on the resource", () => {
    expect(access.filter({ id: "u1", roles: ["user"] }, "post:update")).toEqual({ type: "eq", field: "authorId", value: "u1" });
  });
  it("combines several conditions with OR (including inherited ones)", () => {
    const f = access.filter({ id: "u1", teamId: 7, roles: ["teamMember"] }, "post:read");
    expect(f).toEqual({
      type: "or",
      filters: [
        { type: "eq", field: "status", value: "published" },
        { type: "and", filters: [{ type: "eq", field: "teamId", value: 7 }, { type: "in", field: "status", values: ["draft", "review"] }] },
      ],
    });
  });
  it("conditional deny becomes NOT; unconditional deny becomes none", () => {
    expect(access.filter({ roles: ["editor"] }, "post:update")).toEqual({ type: "not", filter: { type: "eq", field: "locked", value: true } });
    expect(access.filter({ roles: ["editor", "banned"] }, "post:read")).toEqual({ type: "none" });
  });
  it("is tenant-aware", () => {
    const u = { id: "u1", roles: { acme: ["admin"], globex: ["user"] } };
    expect(access.filter(u, "post:update", { tenant: "acme" })).toEqual({ type: "all" });
    expect(access.filter(u, "post:update", { tenant: "globex" })).toEqual({ type: "eq", field: "authorId", value: "u1" });
    expect(access.filter(u, "post:update")).toEqual({ type: "none" });
  });
  it("throws NotFilterableError for custom conditions, unless the permission is already unconditional", () => {
    expect(() => access.filter({ roles: ["custom"] }, "post:publish")).toThrow(NotFilterableError);
    try {
      access.filter({ roles: ["custom"] }, "post:publish");
    } catch (e) {
      expect((e as NotFilterableError).code).toBe("NOT_FILTERABLE");
      expect((e as NotFilterableError).role).toBe("custom");
    }
    expect(access.filter({ roles: ["custom", "admin"] }, "post:publish")).toEqual({ type: "all" });
  });

  it("selects exactly the rows can() allows (every subject x permission x row)", () => {
    const rows = [];
    for (const authorId of ["u1", "u2"]) for (const status of ["published", "draft", "review"]) for (const teamId of [7, 8]) for (const locked of [true, false]) rows.push({ authorId, status, teamId, locked });
    const subjects = [
      { id: "u1", teamId: 7, roles: ["user"] },
      { id: "u2", teamId: 7, roles: ["teamMember"] },
      { id: "u1", teamId: 8, roles: ["editor"] },
      { id: "u1", teamId: 7, roles: ["editor", "teamMember"] },
      { id: "u1", teamId: 7, roles: ["admin"] },
      { id: "u1", teamId: 7, roles: ["admin", "banned"] },
      { teamId: 7, roles: ["user"] },
      { roles: [] },
    ];
    for (const s of subjects) {
      for (const perm of ["post:read", "post:update", "post:delete"] as const) {
        const f = access.filter(s, perm);
        for (const row of rows) {
          expect(evalFilter(f, row), `${JSON.stringify(s)} ${perm} ${JSON.stringify(row)}`).toBe(access.can(s, perm, row));
        }
      }
    }
  });
});

describe("toPrisma()", () => {
  it("converts every node type", () => {
    expect(toPrisma({ type: "all" })).toEqual({});
    expect(toPrisma({ type: "none" })).toEqual({ OR: [] });
    expect(toPrisma({ type: "eq", field: "authorId", value: "u1" })).toEqual({ authorId: "u1" });
    expect(toPrisma({ type: "in", field: "status", values: ["a", "b"] })).toEqual({ status: { in: ["a", "b"] } });
    expect(toPrisma({ type: "and", filters: [{ type: "eq", field: "a", value: 1 }, { type: "not", filter: { type: "eq", field: "b", value: 2 } }] })).toEqual({
      AND: [{ a: 1 }, { NOT: { b: 2 } }],
    });
  });
  it("matches the documented shape for a real case", () => {
    const f = access.filter({ id: "u1", teamId: 7, roles: ["teamMember"] }, "post:read");
    expect(toPrisma(f)).toEqual({
      OR: [{ status: "published" }, { AND: [{ teamId: 7 }, { status: { in: ["draft", "review"] } }] }],
    });
    expect(toPrisma(access.filter({ roles: ["editor"] }, "post:update"))).toEqual({ NOT: { locked: true } });
  });
});

describe("toDrizzle()", () => {
  const posts = sqliteTable("posts", {
    authorId: text("author_id"),
    status: text("status"),
    teamId: integer("team_id"),
    locked: integer("locked"),
  });
  const dialect = new SQLiteSyncDialect();
  const q = (f: Filter) => {
    const w = toDrizzle(f, posts);
    return w ? dialect.sqlToQuery(w) : undefined;
  };

  it("returns undefined for everything, and a false condition for nothing", () => {
    expect(q({ type: "all" })).toBeUndefined();
    expect(q({ type: "none" })?.sql).toBe("1 = 0");
    expect(q({ type: "in", field: "status", values: [] })?.sql).toBe("1 = 0");
  });
  it("builds eq / in / and / or / not with bound parameters", () => {
    expect(q({ type: "eq", field: "authorId", value: "u1" })).toMatchObject({ sql: '"posts"."author_id" = ?', params: ["u1"] });
    const r = q(access.filter({ id: "u1", teamId: 7, roles: ["teamMember"] }, "post:read"))!;
    expect(r.sql).toBe('("posts"."status" = ? or ("posts"."team_id" = ? and "posts"."status" in (?, ?)))');
    expect(r.params).toEqual(["published", 7, "draft", "review"]);
    expect(q(access.filter({ roles: ["editor"] }, "post:update"))?.sql).toBe('not "posts"."locked" = ?');
  });
  it("handles hand-written trees with all / none inside", () => {
    expect(q({ type: "or", filters: [{ type: "all" }, { type: "eq", field: "status", value: "x" }] })).toBeUndefined();
    expect(q({ type: "not", filter: { type: "all" } })?.sql).toBe("1 = 0");
    expect(q({ type: "and", filters: [{ type: "all" }, { type: "eq", field: "status", value: "x" }] })?.sql).toBe('"posts"."status" = ?');
  });
  it("rejects unknown fields with a clear message", () => {
    expect(() => toDrizzle({ type: "eq", field: "nope", value: 1 }, posts)).toThrow(/no column "nope"/);
  });
});

describe("permission matrix", () => {
  const m = permissionMatrix(access);
  it("derives each cell from inheritance, wildcards, conditions and deny", () => {
    expect(m.cells.user!["post:read"]).toBe("conditional");
    expect(m.cells.user!["comment:read"]).toBe("none");
    expect(m.cells.admin!["post:delete"]).toBe("allow");
    expect(m.cells.editor!["post:read"]).toBe("allow");
    expect(m.cells.editor!["post:update"]).toBe("conditional"); // allowed, but a conditional deny may apply
    expect(m.cells.banned!["post:read"]).toBe("denied");
    expect(m.permissions).toEqual(access.permissions as unknown as string[]);
  });
  it("renders markdown", () => {
    const md = matrixToMarkdown(m);
    expect(md.split("\n")[0]).toBe("| Permission | user | teamMember | editor | admin | banned | custom |");
    expect(md).toContain("| `post:delete` | 🔶 | 🔶 | 🔶 | ✅ | ⛔ | – |");
    expect(md).toContain("✅ allowed");
  });
  it("assertMatrix passes on a match and lists every difference otherwise", () => {
    expect(() => assertMatrix(access, { user: { "post:read": "conditional", "comment:read": "none" }, admin: { "post:delete": "allow" } })).not.toThrow();
    expect(() => assertMatrix(access, { user: { "post:read": "allow", "post:delete": "denied" }, ghost: {}, admin: { "nope:x": "allow" } })).toThrow(
      /user × post:read: expected "allow", got "conditional"[\s\S]*user × post:delete: expected "denied", got "conditional"[\s\S]*unknown role "ghost"[\s\S]*unknown permission "nope:x"/,
    );
  });
});
