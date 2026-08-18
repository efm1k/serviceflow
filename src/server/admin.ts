import type { PrismaClient, Role } from "@prisma/client";
import { z } from "zod";
import { badRequest, notFound } from "@/domain/errors";
import { assertAdmin, type Actor } from "@/domain/rbac";
import { writeAudit } from "@/server/audit";

const orgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/),
  isActive: z.boolean().optional(),
});

const siteSchema = z.object({
  organizationId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(4).max(240),
  isActive: z.boolean().optional(),
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().min(4).max(240),
  slaId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

const slaSchema = z.object({
  name: z.string().trim().min(2).max(80),
  firstResponseMinutes: z.coerce.number().int().positive().max(20_000),
  resolutionMinutes: z.coerce.number().int().positive().max(50_000),
  nearBreachMinutes: z.coerce.number().int().positive().max(10_000),
  isActive: z.boolean().optional(),
});

const userSchema = z.object({
  firstName: z.string().trim().min(2).max(60),
  lastName: z.string().trim().min(2).max(60),
  email: z.string().email(),
  username: z.string().trim().min(3).max(40),
  role: z.enum(["CLIENT", "DISPATCHER", "TECHNICIAN", "ADMIN"]),
  organizationId: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function listOrganizations(db: PrismaClient, actor: Actor) {
  assertAdmin(actor);
  return db.organization.findMany({
    include: { _count: { select: { members: true, sites: true, tickets: true } } },
    orderBy: { name: "asc" },
  });
}

export async function createOrganization(db: PrismaClient, actor: Actor, raw: unknown) {
  assertAdmin(actor);
  const input = orgSchema.parse(raw);
  const org = await db.organization.create({ data: input });
  await writeAudit(db, actor, "organization.created", "Organization", org.id, { name: org.name });
  return org;
}

export async function listSites(db: PrismaClient, actor: Actor) {
  assertAdmin(actor);
  return db.site.findMany({
    include: { organization: { select: { id: true, name: true } } },
    orderBy: [{ organization: { name: "asc" } }, { name: "asc" }],
  });
}

export async function createSite(db: PrismaClient, actor: Actor, raw: unknown) {
  assertAdmin(actor);
  const input = siteSchema.parse(raw);
  const org = await db.organization.findUnique({ where: { id: input.organizationId } });
  if (!org) throw badRequest("Организация не найдена");
  const site = await db.site.create({ data: input });
  await writeAudit(db, actor, "site.created", "Site", site.id, { name: site.name });
  return site;
}

export async function listCategories(db: PrismaClient, actor: Actor) {
  assertAdmin(actor);
  return db.ticketCategory.findMany({
    include: { sla: true, _count: { select: { tickets: true } } },
    orderBy: { name: "asc" },
  });
}

export async function createCategory(db: PrismaClient, actor: Actor, raw: unknown) {
  assertAdmin(actor);
  const input = categorySchema.parse(raw);
  const category = await db.ticketCategory.create({
    data: {
      name: input.name,
      slug: input.slug,
      description: input.description,
      slaId: input.slaId ?? null,
      isActive: input.isActive ?? true,
    },
  });
  await writeAudit(db, actor, "category.created", "TicketCategory", category.id, { name: category.name });
  return category;
}

export async function listSlaPolicies(db: PrismaClient, actor: Actor) {
  assertAdmin(actor);
  return db.slaPolicy.findMany({ orderBy: { resolutionMinutes: "asc" } });
}

export async function updateSlaPolicy(db: PrismaClient, actor: Actor, id: string, raw: unknown) {
  assertAdmin(actor);
  const input = slaSchema.parse(raw);
  const existing = await db.slaPolicy.findUnique({ where: { id } });
  if (!existing) throw notFound("SLA не найден");
  const updated = await db.slaPolicy.update({ where: { id }, data: input });
  await writeAudit(db, actor, "sla.updated", "SlaPolicy", id, { name: updated.name });
  return updated;
}

export async function listUsers(db: PrismaClient, actor: Actor) {
  assertAdmin(actor);
  return db.user.findMany({
    include: {
      memberships: { include: { organization: { select: { id: true, name: true } } } },
    },
    orderBy: [{ role: "asc" }, { lastName: "asc" }],
  });
}

export async function createUser(db: PrismaClient, actor: Actor, raw: unknown) {
  assertAdmin(actor);
  const input = userSchema.parse(raw);
  const user = await db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        username: input.username,
        role: input.role as Role,
        isActive: input.isActive ?? true,
      },
    });
    if (input.organizationId && input.role === "CLIENT") {
      await tx.organizationMember.create({
        data: { organizationId: input.organizationId, userId: created.id },
      });
    }
    await writeAudit(tx, actor, "user.created", "User", created.id, { role: created.role });
    return created;
  });
  return user;
}

export async function updateUserRole(db: PrismaClient, actor: Actor, userId: string, raw: unknown) {
  assertAdmin(actor);
  const input = z.object({
    role: z.enum(["CLIENT", "DISPATCHER", "TECHNICIAN", "ADMIN"]),
    isActive: z.boolean().optional(),
  }).parse(raw);
  const existing = await db.user.findUnique({ where: { id: userId } });
  if (!existing) throw notFound("Пользователь не найден");
  const updated = await db.user.update({
    where: { id: userId },
    data: { role: input.role, isActive: input.isActive ?? existing.isActive },
  });
  await writeAudit(db, actor, "user.role_changed", "User", userId, {
    from: existing.role,
    to: updated.role,
  });
  return updated;
}

export async function listAudit(db: PrismaClient, actor: Actor, page = 1, pageSize = 25) {
  assertAdmin(actor);
  const [items, total] = await Promise.all([
    db.auditLog.findMany({
      include: { actor: { select: { firstName: true, lastName: true, role: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.auditLog.count(),
  ]);
  return { items, total, page, pageSize };
}
