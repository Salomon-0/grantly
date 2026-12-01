import { and, eq, inArray, not, or, sql, type SQL } from "drizzle-orm";
import type { Filter } from "./index";

const NOTHING = sql`1 = 0`;

/**
 * Converts a grantly {@link Filter} into a Drizzle `where` condition.
 * `table` maps field names to columns (a Drizzle table works). Returns `undefined` for "everything",
 * which Drizzle's `.where()` accepts as "no filter".
 *
 * @example
 * const rows = await db.select().from(posts).where(toDrizzle(access.filter(user, "post:read"), posts));
 */
export function toDrizzle(filter: Filter, table: Record<string, any>): SQL | undefined {
  const column = (field: string) => {
    const c = table[field];
    if (!c) throw new Error(`grantly: no column "${field}" in the table passed to toDrizzle()`);
    return c;
  };
  const walk = (f: Filter): SQL | undefined => {
    switch (f.type) {
      case "all":
        return undefined;
      case "none":
        return NOTHING;
      case "eq":
        return eq(column(f.field), f.value);
      case "in":
        return f.values.length ? inArray(column(f.field), [...f.values]) : NOTHING;
      case "and":
        return and(...f.filters.map(walk));
      case "or": {
        const parts = f.filters.map(walk);
        return parts.includes(undefined) ? undefined : or(...parts);
      }
      case "not": {
        const inner = walk(f.filter);
        return inner ? not(inner) : NOTHING;
      }
    }
  };
  return walk(filter);
}
