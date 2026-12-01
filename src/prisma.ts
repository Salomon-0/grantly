import type { Filter } from "./index";

/**
 * Converts a grantly {@link Filter} into a Prisma `where` object. No dependency on Prisma.
 *
 * @example
 * const where = toPrisma(access.filter(user, "post:read"));
 * const posts = await prisma.post.findMany({ where });
 */
export function toPrisma(filter: Filter): Record<string, unknown> {
  switch (filter.type) {
    case "all":
      return {};
    case "none":
      return { OR: [] }; // Prisma: an empty OR matches nothing
    case "eq":
      return { [filter.field]: filter.value };
    case "in":
      return { [filter.field]: { in: [...filter.values] } };
    case "and":
      return { AND: filter.filters.map(toPrisma) };
    case "or":
      return { OR: filter.filters.map(toPrisma) };
    case "not":
      return { NOT: toPrisma(filter.filter) };
  }
}
