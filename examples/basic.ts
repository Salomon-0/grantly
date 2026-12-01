import { access } from "./access";

const alice = { id: "alice", roles: ["user"] };
const post = { authorId: "alice" };

console.log("alice can read a post:      ", access.can(alice, "post:read"));
console.log("alice can edit her post:    ", access.can(alice, "post:update", post));
console.log("bob can edit alice's post:  ", access.can({ id: "bob", roles: ["user"] }, "post:update", post));
console.log("manager can delete comments:", access.can({ roles: ["manager"] }, "comment:delete"));

console.log("\n--- multi-tenant: one user, one role per organisation ---");
const carol = { id: "carol", roles: { acme: ["admin"], globex: ["user"] } };
console.log("carol manages acme:  ", access.can(carol, "org:manage", undefined, { tenant: "acme" }));
console.log("carol manages globex:", access.can(carol, "org:manage", undefined, { tenant: "globex" }));

console.log("\n--- assert() throws ForbiddenError ---");
try {
  access.assert(alice, "org:manage");
} catch (e) {
  console.log((e as Error).message);
}

// A typo is a compile-time error:
// access.can(alice, "post:updat");
