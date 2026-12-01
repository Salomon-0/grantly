import type { Access } from "./index";

/**
 * What a role gets for a permission, ignoring any particular resource:
 * - `allow`: always; - `conditional`: only if a condition passes (ownership…); - `denied`: never (a `deny` applies); - `none`: not mentioned.
 */
export type Cell = "allow" | "conditional" | "denied" | "none";

export interface PermissionMatrix {
  roles: string[];
  permissions: string[];
  cells: Record<string, Record<string, Cell>>;
}

/** Role × permission table. Built from `explain`, so it reflects inheritance, wildcards and deny exactly. */
export function permissionMatrix(access: Access<any, any, any, any>): PermissionMatrix {
  const roles: string[] = [...access.roles];
  const permissions: string[] = [...access.permissions];
  const cells: PermissionMatrix["cells"] = {};
  for (const role of roles) {
    cells[role] = {};
    for (const perm of permissions) {
      const rules = access.explain({ roles: [role] }, perm as never).rules;
      const allows = rules.filter((r) => r.effect === "allow");
      const denies = rules.filter((r) => r.effect === "deny");
      cells[role]![perm] = denies.some((r) => !r.conditional)
        ? "denied"
        : !allows.length
          ? "none"
          : allows.some((r) => !r.conditional) && !denies.length
            ? "allow"
            : "conditional";
    }
  }
  return { roles, permissions, cells };
}

const SYMBOL: Record<Cell, string> = { allow: "✅", conditional: "🔶", denied: "⛔", none: "–" };

/** Markdown table, ready to commit as `PERMISSIONS.md`. */
export function matrixToMarkdown(matrix: PermissionMatrix): string {
  const head = `| Permission | ${matrix.roles.join(" | ")} |`;
  const sep = `| --- | ${matrix.roles.map(() => ":---:").join(" | ")} |`;
  const rows = matrix.permissions.map(
    (p) => `| \`${p}\` | ${matrix.roles.map((r) => SYMBOL[matrix.cells[r]![p]!]).join(" | ")} |`,
  );
  return [head, sep, ...rows, "", "✅ allowed · 🔶 conditional (ownership, …) · ⛔ denied · – not granted"].join("\n");
}

/**
 * Lock your permissions in a test: lists every difference between the real matrix and what you expect.
 * Only the listed cells are checked.
 *
 * @example
 * assertMatrix(access, { user: { "post:read": "allow", "post:delete": "none" }, admin: { "post:delete": "allow" } });
 */
export function assertMatrix(access: Access<any, any, any, any>, expected: Record<string, Record<string, Cell>>): void {
  const actual = permissionMatrix(access);
  const problems: string[] = [];
  for (const [role, perms] of Object.entries(expected)) {
    if (!actual.cells[role]) {
      problems.push(`unknown role "${role}"`);
      continue;
    }
    for (const [perm, want] of Object.entries(perms)) {
      const got = actual.cells[role]![perm];
      if (got === undefined) problems.push(`unknown permission "${perm}"`);
      else if (got !== want) problems.push(`${role} × ${perm}: expected "${want}", got "${got}"`);
    }
  }
  if (problems.length) throw new Error(`Permission matrix mismatch:\n  ${problems.join("\n  ")}`);
}
