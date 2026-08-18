import type { PrismaClient } from "@prisma/client";
import type { Actor } from "@/domain/rbac";
import { assertOrganizationAccess } from "@/domain/rbac";

export async function getLookups(db: PrismaClient, actor: Actor) {
  const orgFilter =
    actor.role === "CLIENT" ? { id: { in: actor.organizationIds } } : {};

  const [organizations, sites, categories, technicians, sla] = await Promise.all([
    db.organization.findMany({
      where: { isActive: true, ...orgFilter },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.site.findMany({
      where: {
        isActive: true,
        ...(actor.role === "CLIENT" ? { organizationId: { in: actor.organizationIds } } : {}),
      },
      select: { id: true, name: true, address: true, organizationId: true },
      orderBy: { name: "asc" },
    }),
    db.ticketCategory.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    actor.role === "CLIENT"
      ? Promise.resolve([])
      : db.user.findMany({
          where: { role: "TECHNICIAN", isActive: true },
          select: { id: true, firstName: true, lastName: true },
          orderBy: { lastName: "asc" },
        }),
    db.slaPolicy.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        priority: true,
        firstResponseMinutes: true,
        resolutionMinutes: true,
      },
      orderBy: { resolutionMinutes: "asc" },
    }),
  ]);

  return {
    organizations,
    sites,
    categories,
    technicians: technicians.map((user) => ({
      id: user.id,
      name: `${user.firstName} ${user.lastName}`.trim(),
    })),
    sla,
  };
}

export async function assertSiteInOrg(db: PrismaClient, actor: Actor, siteId: string) {
  const site = await db.site.findUnique({ where: { id: siteId } });
  if (!site) return null;
  assertOrganizationAccess(actor, site.organizationId);
  return site;
}
