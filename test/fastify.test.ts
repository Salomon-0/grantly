import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { defineAccess, owner } from "../src/index";
import { grantlyPlugin } from "../src/fastify";

const access = defineAccess({
  resources: { post: ["read", "update"], org: ["manage"] },
  roles: {
    user: { allow: ["post:read", { can: "post:update", when: owner("authorId") }] },
    admin: { extends: ["user"], allow: ["org:manage"] },
  },
});

const build = async (user: any, withTenant = false) => {
  const app = Fastify();
  app.addHook("onRequest", async (req) => {
    (req as any).user = user;
  });
  await app.register(grantlyPlugin, { access, ...(withTenant ? { tenant: (req: any) => req.params.org } : {}) });
  app.get("/posts", { preHandler: app.can("post:read") }, async () => ({ ok: true }));
  app.put(
    "/posts/:id",
    { preHandler: app.can("post:update", { resource: async (req: any) => ({ authorId: req.params.id }) }) },
    async () => ({ ok: true }),
  );
  app.get("/orgs/:org", { preHandler: app.hasRole("admin", { tenant: (req: any) => req.params.org }) }, async () => ({ ok: true }));
  app.get("/orgs/:org/manage", { preHandler: app.can("org:manage") }, async () => ({ ok: true }));
  return app;
};

describe("fastify adapter", () => {
  it("401 / 403 / 200", async () => {
    expect((await (await build(undefined)).inject("/posts")).statusCode).toBe(401);
    expect((await (await build({ roles: [] })).inject("/posts")).statusCode).toBe(403);
    expect((await (await build({ roles: ["user"] })).inject("/posts")).statusCode).toBe(200);
  });
  it("ownership", async () => {
    const app = await build({ id: "u1", roles: ["user"] });
    expect((await app.inject({ method: "PUT", url: "/posts/u1" })).statusCode).toBe(200);
    expect((await app.inject({ method: "PUT", url: "/posts/u2" })).statusCode).toBe(403);
  });
  it("multi-tenant via role and via default tenant resolver", async () => {
    const u = { roles: { acme: ["admin"], globex: ["user"] } };
    const app = await build(u, true);
    expect((await app.inject("/orgs/acme")).statusCode).toBe(200);
    expect((await app.inject("/orgs/globex")).statusCode).toBe(403);
    expect((await app.inject("/orgs/acme/manage")).statusCode).toBe(200);
    expect((await app.inject("/orgs/globex/manage")).statusCode).toBe(403);
    expect((await (await build(undefined)).inject("/orgs/acme")).statusCode).toBe(401);
  });
  it("supports a custom subject resolver", async () => {
    const app = Fastify();
    await app.register(grantlyPlugin, {
      access,
      subject: (req) => (req.headers["x-role"] ? { roles: [String(req.headers["x-role"])] } : null),
    });
    app.get("/posts", { preHandler: app.can("post:read") }, async () => ({ ok: true }));
    expect((await app.inject({ url: "/posts", headers: { "x-role": "user" } })).statusCode).toBe(200);
    expect((await app.inject({ url: "/posts" })).statusCode).toBe(401);
  });
});
