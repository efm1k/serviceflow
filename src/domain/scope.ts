import type { Prisma } from "@prisma/client";
import type { Actor } from "@/domain/rbac";

export function ticketScopeWhere(actor: Actor): Prisma.TicketWhereInput {
  if (actor.role === "CLIENT") {
    return { organizationId: { in: actor.organizationIds } };
  }
  if (actor.role === "TECHNICIAN") {
    return { assignedToId: actor.id };
  }
  return {};
}

export function commentVisibilityWhere(actor: Actor): Prisma.TicketCommentWhereInput | undefined {
  if (actor.role === "CLIENT") {
    return { visibility: "PUBLIC" };
  }
  return undefined;
}

export function buildTicketSearch(query: string): Prisma.TicketWhereInput {
  const q = query.trim();
  if (!q) return {};
  return {
    OR: [
      { number: { contains: q, mode: "insensitive" } },
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { organization: { name: { contains: q, mode: "insensitive" } } },
      { site: { name: { contains: q, mode: "insensitive" } } },
    ],
  };
}
