import type {
  CommentVisibility,
  Prisma,
  Ticket,
  TicketPriority,
  TicketStatus,
} from "@prisma/client";
import { PRIORITY_LABELS, ROLE_LABELS, SLA_STATE_LABELS, STATUS_LABELS } from "@/domain/labels";
import type { Actor } from "@/domain/rbac";
import { canSeeInternalNotes } from "@/domain/rbac";
import { computeSlaState, slaBadgeText, type SlaState } from "@/domain/sla";

type UserRef = {
  id: string;
  firstName: string;
  lastName: string;
  role: Actor["role"];
};

export type TicketListRecord = Ticket & {
  organization: { id: string; name: string };
  site: { id: string; name: string; address: string };
  category: { id: string; name: string };
  sla: { id: string; name: string; nearBreachMinutes: number } | null;
  assignedTo: UserRef | null;
  createdBy: UserRef;
};

export type TicketDetailRecord = TicketListRecord & {
  comments: Array<{
    id: string;
    body: string;
    visibility: CommentVisibility;
    createdAt: Date;
    author: UserRef;
  }>;
  attachments: Array<{
    id: string;
    originalName: string;
    storageKey: string;
    mimeType: string;
    byteSize: number;
    createdAt: Date;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: TicketStatus | null;
    toStatus: TicketStatus;
    note: string | null;
    createdAt: Date;
    changedBy: UserRef;
  }>;
  workEntries: Array<{
    id: string;
    description: string;
    durationHours: number;
    createdAt: Date;
    performedBy: UserRef;
  }>;
  materials: Array<{
    id: string;
    name: string;
    quantity: number;
    unit: string;
    createdAt: Date;
    createdBy: UserRef;
  }>;
  assignments: Array<{
    id: string;
    createdAt: Date;
    user: UserRef;
    assignedBy: UserRef;
  }>;
};

export const userRefSelect = {
  id: true,
  firstName: true,
  lastName: true,
  role: true,
} satisfies Prisma.UserSelect;

export const ticketListInclude = {
  organization: { select: { id: true, name: true } },
  site: { select: { id: true, name: true, address: true } },
  category: { select: { id: true, name: true } },
  sla: { select: { id: true, name: true, nearBreachMinutes: true } },
  assignedTo: { select: userRefSelect },
  createdBy: { select: userRefSelect },
} satisfies Prisma.TicketInclude;

export const ticketDetailInclude = {
  ...ticketListInclude,
  comments: { include: { author: { select: userRefSelect } }, orderBy: { createdAt: "asc" } },
  attachments: { orderBy: { createdAt: "asc" } },
  statusHistory: {
    include: { changedBy: { select: userRefSelect } },
    orderBy: { createdAt: "asc" },
  },
  workEntries: {
    include: { performedBy: { select: userRefSelect } },
    orderBy: { createdAt: "asc" },
  },
  materials: {
    include: { createdBy: { select: userRefSelect } },
    orderBy: { createdAt: "asc" },
  },
  assignments: {
    include: {
      user: { select: userRefSelect },
      assignedBy: { select: userRefSelect },
    },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.TicketInclude;

export function formatUser(user: UserRef | null) {
  if (!user) return null;
  return {
    id: user.id,
    name: `${user.firstName} ${user.lastName}`.trim(),
    role: user.role,
    roleLabel: ROLE_LABELS[user.role],
  };
}

export function slaView(ticket: TicketListRecord, now = new Date()) {
  const nearBreach = ticket.sla?.nearBreachMinutes ?? 45;
  const state: SlaState = computeSlaState(ticket, now, nearBreach);
  return {
    state,
    stateLabel: SLA_STATE_LABELS[state],
    dueAt: ticket.dueAt?.toISOString() ?? null,
    firstResponseDueAt: ticket.firstResponseDueAt?.toISOString() ?? null,
    firstResponseAt: ticket.firstResponseAt?.toISOString() ?? null,
    badge: slaBadgeText(state, ticket.dueAt, now),
  };
}

export function serializeTicketListItem(ticket: TicketListRecord, now = new Date()) {
  return {
    id: ticket.id,
    number: ticket.number,
    title: ticket.title,
    organization: ticket.organization,
    site: ticket.site,
    category: ticket.category,
    priority: ticket.priority,
    priorityLabel: PRIORITY_LABELS[ticket.priority as TicketPriority],
    status: ticket.status,
    statusLabel: STATUS_LABELS[ticket.status],
    assignedTo: formatUser(ticket.assignedTo),
    createdBy: formatUser(ticket.createdBy),
    sla: slaView(ticket, now),
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
  };
}

export type ActivityItem = {
  id: string;
  type: string;
  at: string;
  title: string;
  body?: string;
  visibility?: CommentVisibility;
  actor?: ReturnType<typeof formatUser>;
};

export function serializeTicketDetail(ticket: TicketDetailRecord, actor: Actor, now = new Date()) {
  const showInternal = canSeeInternalNotes(actor);
  const comments = ticket.comments.filter((item) => showInternal || item.visibility === "PUBLIC");
  const materials = showInternal ? ticket.materials : [];

  const activity: ActivityItem[] = [];

  for (const event of ticket.statusHistory) {
    activity.push({
      id: `status-${event.id}`,
      type: "status",
      at: event.createdAt.toISOString(),
      title: event.fromStatus
        ? `Статус: ${STATUS_LABELS[event.fromStatus]} → ${STATUS_LABELS[event.toStatus]}`
        : `Заявка создана · ${STATUS_LABELS[event.toStatus]}`,
      body: event.note ?? undefined,
      actor: formatUser(event.changedBy),
    });
  }

  for (const assignment of ticket.assignments) {
    activity.push({
      id: `assign-${assignment.id}`,
      type: "assignment",
      at: assignment.createdAt.toISOString(),
      title: `Назначен исполнитель: ${assignment.user.firstName} ${assignment.user.lastName}`,
      actor: formatUser(assignment.assignedBy),
    });
  }

  for (const comment of comments) {
    activity.push({
      id: `comment-${comment.id}`,
      type: comment.visibility === "INTERNAL" ? "internal_note" : "comment",
      at: comment.createdAt.toISOString(),
      title: comment.visibility === "INTERNAL" ? "Внутренняя заметка" : "Комментарий",
      body: comment.body,
      visibility: comment.visibility,
      actor: formatUser(comment.author),
    });
  }

  for (const work of ticket.workEntries) {
    activity.push({
      id: `work-${work.id}`,
      type: "work",
      at: work.createdAt.toISOString(),
      title: `Работа: ${work.description}`,
      body: `${work.durationHours} ч`,
      actor: formatUser(work.performedBy),
    });
  }

  for (const material of materials) {
    activity.push({
      id: `material-${material.id}`,
      type: "material",
      at: material.createdAt.toISOString(),
      title: `Материал: ${material.name}`,
      body: `${material.quantity} ${material.unit}`,
      actor: formatUser(material.createdBy),
    });
  }

  for (const file of ticket.attachments) {
    activity.push({
      id: `file-${file.id}`,
      type: "attachment",
      at: file.createdAt.toISOString(),
      title: `Вложение: ${file.originalName}`,
    });
  }

  activity.sort((a, b) => a.at.localeCompare(b.at));

  const totalHours = ticket.workEntries.reduce((sum, item) => sum + item.durationHours, 0);

  return {
    ...serializeTicketListItem(ticket, now),
    description: ticket.description,
    resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
    closedAt: ticket.closedAt?.toISOString() ?? null,
    firstResponseAt: ticket.firstResponseAt?.toISOString() ?? null,
    comments: comments.map((item) => ({
      id: item.id,
      body: item.body,
      visibility: item.visibility,
      createdAt: item.createdAt.toISOString(),
      author: formatUser(item.author),
    })),
    attachments: ticket.attachments.map((item) => ({
      id: item.id,
      originalName: item.originalName,
      mimeType: item.mimeType,
      byteSize: item.byteSize,
      url: `/api/files/${item.storageKey}`,
      createdAt: item.createdAt.toISOString(),
    })),
    workEntries: ticket.workEntries.map((item) => ({
      id: item.id,
      description: item.description,
      durationHours: item.durationHours,
      createdAt: item.createdAt.toISOString(),
      performedBy: formatUser(item.performedBy),
    })),
    materials: materials.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      createdAt: item.createdAt.toISOString(),
      createdBy: formatUser(item.createdBy),
    })),
    statusHistory: ticket.statusHistory.map((item) => ({
      id: item.id,
      fromStatus: item.fromStatus,
      fromStatusLabel: item.fromStatus ? STATUS_LABELS[item.fromStatus] : null,
      toStatus: item.toStatus,
      toStatusLabel: STATUS_LABELS[item.toStatus],
      note: item.note,
      createdAt: item.createdAt.toISOString(),
      changedBy: formatUser(item.changedBy),
    })),
    totalHours,
    activity,
    permissions: {
      canCommentPublic: true,
      canCommentInternal: canSeeInternalNotes(actor),
      canSeeInternal: showInternal,
      canSeeMaterials: showInternal,
    },
  };
}
