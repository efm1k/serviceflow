import type { PrismaClient } from "@prisma/client";
import { OPEN_STATUSES } from "@/domain/status";
import { computeSlaState } from "@/domain/sla";
import { ticketScopeWhere } from "@/domain/scope";
import type { Actor } from "@/domain/rbac";
import { ticketListInclude, type TicketListRecord } from "@/server/serialize";
import { STATUS_LABELS, PRIORITY_LABELS } from "@/domain/labels";

export async function getDashboard(db: PrismaClient, actor: Actor, now = new Date()) {
  const scope = ticketScopeWhere(actor);
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [open, createdNew, inProgress, critical, completedPeriod, recent, technicians, audit, statusGroups, priorityGroups] =
    await Promise.all([
      db.ticket.count({ where: { ...scope, status: { in: OPEN_STATUSES } } }),
      db.ticket.count({ where: { ...scope, status: "NEW" } }),
      db.ticket.count({
        where: {
          ...scope,
          status: { in: ["ASSIGNED", "DIAGNOSTICS", "IN_PROGRESS", "QUALITY_CHECK"] },
        },
      }),
      db.ticket.count({
        where: { ...scope, priority: "CRITICAL", status: { in: OPEN_STATUSES } },
      }),
      db.ticket.count({
        where: { ...scope, status: "COMPLETED", closedAt: { gte: since } },
      }),
      db.ticket.findMany({
        where: { ...scope, status: { in: OPEN_STATUSES } },
        include: ticketListInclude,
        orderBy: { updatedAt: "desc" },
        take: 200,
      }),
      db.user.findMany({
        where: { role: "TECHNICIAN", isActive: true },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          assignedTickets: {
            where: { status: { in: OPEN_STATUSES } },
            select: { id: true },
          },
        },
      }),
      db.auditLog.findMany({
        where: actor.role === "CLIENT" ? { entityId: "__none__" } : {},
        include: { actor: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      db.ticket.groupBy({
        by: ["status"],
        where: scope,
        _count: { _all: true },
      }),
      db.ticket.groupBy({
        by: ["priority"],
        where: { ...scope, status: { in: OPEN_STATUSES } },
        _count: { _all: true },
      }),
    ]);

  const tickets = recent as TicketListRecord[];
  const overdue = tickets.filter((ticket) => {
    if (!OPEN_STATUSES.includes(ticket.status)) return false;
    return computeSlaState(ticket, now, ticket.sla?.nearBreachMinutes ?? 45) === "OVERDUE";
  }).length;

  const byStatus = Object.entries(STATUS_LABELS).map(([status, label]) => ({
    status,
    label,
    count: statusGroups.find((item) => item.status === status)?._count._all ?? 0,
  }));

  const byPriority = Object.entries(PRIORITY_LABELS).map(([priority, label]) => ({
    priority,
    label,
    count: priorityGroups.find((item) => item.priority === priority)?._count._all ?? 0,
  }));

  return {
    kpis: {
      open,
      createdNew,
      inProgress,
      overdue,
      critical,
      completedPeriod,
    },
    byStatus,
    byPriority,
    technicianLoad: technicians.map((user) => ({
      id: user.id,
      name: `${user.firstName} ${user.lastName}`.trim(),
      openCount: user.assignedTickets.length,
    })),
    recentEvents: audit.map((item) => ({
      id: item.id,
      action: item.action,
      entityType: item.entityType,
      entityId: item.entityId,
      at: item.createdAt.toISOString(),
      actor: `${item.actor.firstName} ${item.actor.lastName}`.trim(),
    })),
  };
}
