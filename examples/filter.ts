// Turn permissions into database queries, and print the permission matrix.
import { defineAccess, owner, where } from "grantly";
import { toPrisma } from "grantly/prisma";
import { matrixToMarkdown, permissionMatrix } from "grantly/matrix";

const access = defineAccess({
  resources: { post: ["read", "update", "delete"] },
  roles: {
    user: {
      allow: [
        { can: "post:read", when: where({ status: "published" }) },
        { can: ["post:update", "post:delete"], when: owner("authorId") },
      ],
    },
    teamMember: {
      extends: ["user"],
      allow: [{ can: "post:read", when: where({ teamId: (user: any) => user.teamId }) }],
    },
    editor: { extends: ["user"], allow: ["post:read", "post:update"], deny: [{ can: "post:update", when: where({ locked: true }) }] },
    admin: { allow: ["*"] },
  },
});

const alice = { id: "alice", teamId: 7, roles: ["teamMember"] };

console.log("Which posts can alice read? (Prisma `where`)");
console.log(JSON.stringify(toPrisma(access.filter(alice, "post:read")), null, 2));

console.log("\nWhich posts can an editor update?");
console.log(JSON.stringify(toPrisma(access.filter({ roles: ["editor"] }, "post:update"))));

console.log("\nPermission matrix (commit it as PERMISSIONS.md):\n");
console.log(matrixToMarkdown(permissionMatrix(access)));
