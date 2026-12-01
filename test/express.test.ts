import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { defineAccess, owner } from "../src/index";
import { requirePermission, requireRole } from "../src/express";

const access = defineAccess({
  resources: { post: ["read", "update"], org: ["manage"] },
  roles: {
    user: { allow: ["post:read", { can: "post:update", when: owner("authorId") }] },
    admin: { extends: ["user"], allow: ["org:manage"] },
  },
});

const ok = (_q: unknown, r: any) => void r.json({ ok: true });

const app = (user: any) => {
  const a = express();
  a.use((req: any, _res, next) => {
    req.user = user;
    next();
  });
  a.get("/posts", requirePermission(access, "post:read"), ok);
  a.put(
    "/posts/:id",
    requirePermission(access, "post:update", { resource: async (req: any) => ({ authorId: req.params.id }) }),
    ok,
  );
  a.get("/orgs/:org", requireRole(access, "admin", { tenant: (req: any) => req.params.org }), ok);
  a.get("/orgs/:org/manage", requirePermission(access, "org:manage", { tenant: (req: any) => req.params.org }), ok);
  a.get(
    "/boom",
    requirePermission(access, "post:read", {
      subject: () => {
        throw new Error("x");
      },
    }),
    ok,
  );
  a.get(
    "/boom-role",
    requireRole(access, ["admin"], {
      subject: () => {
        throw new Error("y");
      },
    }),
    ok,
  );
  a.get(
    "/custom",
    requirePermission(access, "org:manage", {
      onDenied: (_q, res, _n, status) => void res.status(status).json({ custom: status }),
    }),
    ok,
  );
  a.use((err: Error, _q: any, res: any, _n: any) => res.status(500).json({ err: err.message }));
  return a;
};

describe("express adapter", () => {
  it("401 without subject, 403 when denied, 200 when allowed", async () => {
    expect((await request(app(undefined)).get("/posts")).status).toBe(401);
    expect((await request(app({ id: "u1", roles: [] })).get("/posts")).status).toBe(403);
    expect((await request(app({ id: "u1", roles: ["user"] })).get("/posts")).status).toBe(200);
  });
  it("evaluates ownership with an async resource resolver", async () => {
    const u = { id: "u1", roles: ["user"] };
    expect((await request(app(u)).put("/posts/u1")).status).toBe(200);
    expect((await request(app(u)).put("/posts/u2")).status).toBe(403);
  });
  it("is multi-tenant aware (permissions and roles)", async () => {
    const u = { id: "u1", roles: { acme: ["admin"], globex: ["user"] } };
    expect((await request(app(u)).get("/orgs/acme")).status).toBe(200);
    expect((await request(app(u)).get("/orgs/globex")).status).toBe(403);
    expect((await request(app(u)).get("/orgs/acme/manage")).status).toBe(200);
    expect((await request(app(u)).get("/orgs/globex/manage")).status).toBe(403);
    expect((await request(app(undefined)).get("/orgs/acme")).status).toBe(401);
  });
  it("forwards errors to next() and supports onDenied", async () => {
    expect((await request(app({ roles: ["user"] })).get("/boom")).body).toEqual({ err: "x" });
    expect((await request(app({ roles: ["user"] })).get("/boom-role")).body).toEqual({ err: "y" });
    expect((await request(app({ roles: ["user"] })).get("/custom")).body).toEqual({ custom: 403 });
    expect((await request(app(undefined)).get("/custom")).body).toEqual({ custom: 401 });
  });
});
