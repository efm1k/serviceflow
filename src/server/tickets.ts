import {
  Prisma,
  type PrismaClient,
  type TicketPriority,
  type TicketStatus,
} from "@prisma/client";
import { z } from "zod";
import { badRequest, forbidden, notFound } from "@/domain/errors";
import {
  assertOrganizationAccess,
  assertTicketAccess,
  canAssignTechnician,
  canChangeSla,
  canConfirmCompletion,
  canCreateTicket,
  type Actor,
} from "@/domain/rbac";
import { buildTicketSearch, ticketScopeWhere } from "@/domain/scope";
import { computeSlaDeadlines, computeSlaState, type SlaState } from "@/domain/sla";
import { assertTransition, isResolvedStatus } from "@/domain/status";
import { writeAudit } from "@/server/audit";
import {
  serializeTicketDetail,
  serializeTicketListItem,
  ticketDetailInclude,
  ticketListInclude,
  type TicketDetailRecord,
  type TicketListRecord,
} from "@/server/serialize";
import type { NotificationService } from "@/lib/notifications/service";

const createTicketSchema = z.object({
  organizationId: z.string().min(1).optional(),
  siteId: z.string().min(1),
  categoryId: z.string().min(1),
  title: z.string().trim().min(8).max(180),
  description: z.string().trim().min(12).max(4000),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "CRITICAL"]).default("NORMAL"),
});

const listSchema = z.object({
  q: z.string().optional().default(""),
  status: z.string().optional(),
  priority: z.string().optional(),
  organizationId: z.string().optional(),
  siteId: z.string().optional(),
  categoryId: z.string().optional(),
  technicianId: z.string().optional(),
  slaState: z.enum(["ON_TRACK", "NEAR_BREACH", "OVERDUE", "FULFILLED"]).optional(),
  sort: z.enum(["createdAt", "dueAt", "priority", "status", "number"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(50).default(12),
});

async function nextTicketNumber(db: PrismaClient | Prisma.TransactionClient): Promise<string> {
  const counter = await db.ticketCounter.upsert({
    where: { id: "tickets" },
    create: { id: "tickets", value: 1000 },
    update: { value: { increment: 1 } },
  });
  return `SF-${counter.value}`;
}

async function policyForPriority(db: PrismaClient | Prisma.TransactionClient, priority: TicketPriority) {
  const policy = await db.slaPolicy.findUnique({ where: { priority } });
  if (!policy || !policy.isActive) {
    throw badRequest("Для выбранного приоритета не настроено SLA");
  }
  return policy;
}

function markFirstResponse<T extends { firstResponseAt: Date | null }>(
  ticket: T,
  now: Date,
): Date | null {
  return ticket.firstResponseAt ?? now;
}

export async function listTickets(
  db: PrismaClient,
  actor: Actor,
  rawQuery: Record<string, string | string[] | undefined>,
  now = new Date(),
) {
  const query = Object.fromEntries(
    Object.entries(rawQuery).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  const filters = listSchema.parse(query);
  const where: Prisma.TicketWhereInput = {
    AND: [ticketScopeWhere(actor), buildTicketSearch(filters.q)],
  };

  if (filters.status) where.status = filters.status as TicketStatus;
  if (filters.priority) where.priority = filters.priority as TicketPriority;
  if (filters.organizationId) {
    assertOrganizationAccess(actor, filters.organizationId);
    where.organizationId = filters.organizationId;
  }
  if (filters.siteId) where.siteId = filters.siteId;
  if (filters.categoryId) where.categoryId = filters.categoryId;
  if (filters.technicianId) where.assignedToId = filters.technicianId;

  const orderBy: Prisma.TicketOrderByWithRelationInput = { [filters.sort]: filters.order };

  const [rows, total] = await Promise.all([
    db.ticket.findMany({
      where,
      include: ticketListInclude,
      orderBy,
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.slaState ? 200 : filters.pageSize,
    }),
    db.ticket.count({ where }),
  ]);

  let items = (rows as TicketListRecord[]).map((ticket) => serializeTicketListItem(ticket, now));
  if (filters.slaState) {
    items = items.filter((item) => item.sla.state === filters.slaState);
  }

  const paged = filters.slaState
    ? items.slice((filters.page - 1) * filters.pageSize, filters.page * filters.pageSize)
    : items;

  return {
    items: paged,
    page: filters.page,
    pageSize: filters.pageSize,
    total: filters.slaState ? items.length : total,
    filters,
  };
}

export async function getTicket(db: PrismaClient, actor: Actor, idOrNumber: string, now = new Date()) {
  const ticket = await db.ticket.findFirst({
    where: {
      AND: [
        ticketScopeWhere(actor),
        { OR: [{ id: idOrNumber }, { number: idOrNumber }] },
      ],
    },
    include: ticketDetailInclude,
  });
  if (!ticket) throw notFound("Заявка не найдена");
  assertTicketAccess(actor, ticket);
  return serializeTicketDetail(ticket as TicketDetailRecord, actor, now);
}

export async function createTicket(
  db: PrismaClient,
  actor: Actor,
  raw: unknown,
  notifications: NotificationService,
) {
  if (!canCreateTicket(actor)) throw forbidden("Недостаточно прав для создания заявки");
  const input = createTicketSchema.parse(raw);

  const site = await db.site.findUnique({
    where: { id: input.siteId },
    include: { organization: true },
  });
  if (!site || !site.isActive) throw badRequest("Объект недоступен");

  const organizationId = input.organizationId ?? site.organizationId;
  if (site.organizationId !== organizationId) {
    throw badRequest("Объект не принадлежит выбранной организации");
  }
  assertOrganizationAccess(actor, organizationId);
  if (actor.role === "CLIENT" && !actor.organizationIds.includes(organizationId)) {
    throw forbidden("Клиент может создавать заявки только по своей организации");
  }

  const category = await db.ticketCategory.findUnique({ where: { id: input.categoryId } });
  if (!category || !category.isActive) throw badRequest("Категория недоступна");

  const policy = await policyForPriority(db, input.priority);
  const now = new Date();
  const deadlines = computeSlaDeadlines(now, policy);

  const created = await db.$transaction(async (tx) => {
    const number = await nextTicketNumber(tx);
    const ticket = await tx.ticket.create({
      data: {
        number,
        organizationId,
        siteId: site.id,
        createdById: actor.id,
        categoryId: category.id,
        title: input.title,
        description: input.description,
        priority: input.priority,
        status: "NEW",
        slaId: policy.id,
        firstResponseDueAt: deadlines.firstResponseDueAt,
        dueAt: deadlines.dueAt,
      },
      include: ticketDetailInclude,
    });
    await tx.ticketStatusHistory.create({
      data: {
        ticketId: ticket.id,
        fromStatus: null,
        toStatus: "NEW",
        changedById: actor.id,
        note: "Заявка создана",
      },
    });
    await writeAudit(tx, actor, "ticket.created", "Ticket", ticket.id, {
      number: ticket.number,
      priority: ticket.priority,
    });
    return tx.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      include: ticketDetailInclude,
    });
  });

  const dispatchers = await db.user.findMany({
    where: { role: { in: ["DISPATCHER", "ADMIN"] }, isActive: true },
    select: { id: true },
  });
  await Promise.all(
    dispatchers.map((user) =>
      notifications.notify({
        userId: user.id,
        ticketId: created.id,
        title: `Новая заявка ${created.number}`,
        body: created.title,
      }),
    ),
  );

  return serializeTicketDetail(created as TicketDetailRecord, actor, now);
}

export async function changeTicketStatus(
  db: PrismaClient,
  actor: Actor,
  ticketId: string,
  raw: unknown,
  notifications: NotificationService,
) {
  const input = z.object({
    status: z.enum([
      "NEW",
      "TRIAGE",
      "ASSIGNED",
      "DIAGNOSTICS",
      "AWAITING_APPROVAL",
      "IN_PROGRESS",
      "QUALITY_CHECK",
      "WAITING_CLIENT",
      "COMPLETED",
      "REOPENED",
      "CANCELLED",
    ]),
    note: z.string().trim().max(500).optional(),
  }).parse(raw);

  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, ...ticketScopeWhere(actor) },
  });
  if (!ticket) throw notFound("Заявка не найдена");
  assertTicketAccess(actor, ticket);
  assertTransition(ticket.status, input.status, actor.role);

  const now = new Date();
  const resolved = isResolvedStatus(input.status);
  const reopened = input.status === "REOPENED";

  const updated = await db.$transaction(async (tx) => {
    const next = await tx.ticket.update({
      where: { id: ticket.id },
      data: {
        status: input.status,
        firstResponseAt: markFirstResponse(ticket, now),
        resolvedAt: resolved ? now : reopened ? null : ticket.resolvedAt,
        closedAt: input.status === "COMPLETED" || input.status === "CANCELLED" ? now : reopened ? null : ticket.closedAt,
      },
      include: ticketDetailInclude,
    });
    await tx.ticketStatusHistory.create({
      data: {
        ticketId: ticket.id,
        fromStatus: ticket.status,
        toStatus: input.status,
        changedById: actor.id,
        note: input.note ?? null,
      },
    });
    await writeAudit(tx, actor, "ticket.status_changed", "Ticket", ticket.id, {
      from: ticket.status,
      to: input.status,
    });
    return next;
  });

  if (input.status === "WAITING_CLIENT") {
    await notifications.notify({
      userId: ticket.createdById,
      ticketId: ticket.id,
      title: `Работы завершены — ${ticket.number}`,
      body: "Ожидается подтверждение клиента",
    });
  }
  if (input.status === "REOPENED" && ticket.assignedToId) {
    await notifications.notify({
      userId: ticket.assignedToId,
      ticketId: ticket.id,
      title: `Заявка ${ticket.number} возвращена на доработку`,
      body: ticket.title,
    });
  }

  return serializeTicketDetail(updated as TicketDetailRecord, actor, now);
}

export async function assignTechnician(
  db: PrismaClient,
  actor: Actor,
  ticketId: string,
  raw: unknown,
  notifications: NotificationService,
) {
  if (!canAssignTechnician(actor)) throw forbidden("Назначать исполнителя может только диспетчер");
  const input = z.object({ userId: z.string().min(1) }).parse(raw);

  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, ...ticketScopeWhere(actor) },
  });
  if (!ticket) throw notFound("Заявка не найдена");

  const technician = await db.user.findUnique({ where: { id: input.userId } });
  if (!technician || technician.role !== "TECHNICIAN" || !technician.isActive) {
    throw badRequest("Можно назначить только активного исполнителя");
  }

  const now = new Date();
  const nextStatus: TicketStatus =
    ticket.status === "NEW" || ticket.status === "TRIAGE" || ticket.status === "REOPENED"
      ? "ASSIGNED"
      : ticket.status;

  const updated = await db.$transaction(async (tx) => {
    const next = await tx.ticket.update({
      where: { id: ticket.id },
      data: {
        assignedToId: technician.id,
        status: nextStatus,
        firstResponseAt: markFirstResponse(ticket, now),
      },
      include: ticketDetailInclude,
    });
    await tx.ticketAssignment.create({
      data: {
        ticketId: ticket.id,
        userId: technician.id,
        assignedById: actor.id,
      },
    });
    if (nextStatus !== ticket.status) {
      await tx.ticketStatusHistory.create({
        data: {
          ticketId: ticket.id,
          fromStatus: ticket.status,
          toStatus: nextStatus,
          changedById: actor.id,
          note: `Назначен ${technician.firstName} ${technician.lastName}`,
        },
      });
    }
    await writeAudit(tx, actor, "ticket.assigned", "Ticket", ticket.id, {
      technicianId: technician.id,
    });
    return next;
  });

  await notifications.notify({
    userId: technician.id,
    ticketId: ticket.id,
    title: `Вам назначена заявка ${ticket.number}`,
    body: ticket.title,
  });

  return serializeTicketDetail(updated as TicketDetailRecord, actor, now);
}

export async function changePriority(
  db: PrismaClient,
  actor: Actor,
  ticketId: string,
  raw: unknown,
) {
  if (!canChangeSla(actor)) throw forbidden("Изменять приоритет и SLA может только диспетчер");
  const input = z.object({
    priority: z.enum(["LOW", "NORMAL", "HIGH", "CRITICAL"]),
  }).parse(raw);

  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, ...ticketScopeWhere(actor) },
  });
  if (!ticket) throw notFound("Заявка не найдена");

  const policy = await policyForPriority(db, input.priority);
  const deadlines = computeSlaDeadlines(ticket.createdAt, policy);

  const updated = await db.$transaction(async (tx) => {
    const next = await tx.ticket.update({
      where: { id: ticket.id },
      data: {
        priority: input.priority,
        slaId: policy.id,
        firstResponseDueAt: deadlines.firstResponseDueAt,
        dueAt: deadlines.dueAt,
      },
      include: ticketDetailInclude,
    });
    await writeAudit(tx, actor, "ticket.priority_changed", "Ticket", ticket.id, {
      from: ticket.priority,
      to: input.priority,
    });
    return next;
  });

  return serializeTicketDetail(updated as TicketDetailRecord, actor);
}

export async function confirmOrReopen(
  db: PrismaClient,
  actor: Actor,
  ticketId: string,
  action: "confirm" | "reopen",
  notifications: NotificationService,
) {
  if (!canConfirmCompletion(actor) && actor.role !== "CLIENT") {
    throw forbidden("Недостаточно прав");
  }
  const target: TicketStatus = action === "confirm" ? "COMPLETED" : "REOPENED";
  return changeTicketStatus(db, actor, ticketId, { status: target }, notifications);
}

export function slaStateOf(
  ticket: {
    status: TicketStatus;
    dueAt: Date | null;
    firstResponseDueAt: Date | null;
    firstResponseAt: Date | null;
    resolvedAt: Date | null;
    createdAt: Date;
  },
  nearBreachMinutes: number,
  now = new Date(),
): SlaState {
  return computeSlaState(ticket, now, nearBreachMinutes);
}
