import type { Role, TicketStatus } from "@prisma/client";
import { badRequest, forbidden } from "@/domain/errors";

const TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  NEW: ["TRIAGE", "ASSIGNED", "CANCELLED"],
  TRIAGE: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["DIAGNOSTICS", "TRIAGE", "CANCELLED"],
  DIAGNOSTICS: ["AWAITING_APPROVAL", "IN_PROGRESS", "ASSIGNED", "CANCELLED"],
  AWAITING_APPROVAL: ["IN_PROGRESS", "ASSIGNED", "CANCELLED"],
  IN_PROGRESS: ["QUALITY_CHECK", "WAITING_CLIENT", "ASSIGNED", "CANCELLED"],
  QUALITY_CHECK: ["WAITING_CLIENT", "COMPLETED", "IN_PROGRESS", "CANCELLED"],
  WAITING_CLIENT: ["COMPLETED", "REOPENED", "IN_PROGRESS"],
  COMPLETED: ["REOPENED"],
  REOPENED: ["ASSIGNED", "DIAGNOSTICS", "IN_PROGRESS"],
  CANCELLED: [],
};

const ROLE_TRANSITIONS: Record<Role, Partial<Record<TicketStatus, TicketStatus[]>>> = {
  CLIENT: {
    WAITING_CLIENT: ["COMPLETED", "REOPENED"],
    QUALITY_CHECK: ["COMPLETED", "REOPENED"],
    COMPLETED: ["REOPENED"],
  },
  TECHNICIAN: {
    ASSIGNED: ["DIAGNOSTICS"],
    DIAGNOSTICS: ["AWAITING_APPROVAL", "IN_PROGRESS"],
    AWAITING_APPROVAL: ["IN_PROGRESS"],
    IN_PROGRESS: ["QUALITY_CHECK", "WAITING_CLIENT"],
    QUALITY_CHECK: ["IN_PROGRESS"],
    REOPENED: ["DIAGNOSTICS", "IN_PROGRESS"],
  },
  DISPATCHER: TRANSITIONS,
  ADMIN: TRANSITIONS,
};

export function allowedTransitions(from: TicketStatus): TicketStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function allowedTransitionsForRole(role: Role, from: TicketStatus): TicketStatus[] {
  return ROLE_TRANSITIONS[role][from] ?? [];
}

export function assertTransition(from: TicketStatus, to: TicketStatus, role: Role): void {
  if (!canTransition(from, to)) {
    throw badRequest("Недопустимый переход статуса");
  }
  const allowed = allowedTransitionsForRole(role, from);
  if (!allowed.includes(to)) {
    throw forbidden("Эта роль не может установить выбранный статус");
  }
}

export const OPEN_STATUSES: TicketStatus[] = [
  "NEW",
  "TRIAGE",
  "ASSIGNED",
  "DIAGNOSTICS",
  "AWAITING_APPROVAL",
  "IN_PROGRESS",
  "QUALITY_CHECK",
  "WAITING_CLIENT",
  "REOPENED",
];

export const TERMINAL_STATUSES: TicketStatus[] = ["COMPLETED", "CANCELLED"];

export function isOpenStatus(status: TicketStatus): boolean {
  return OPEN_STATUSES.includes(status);
}

export function isResolvedStatus(status: TicketStatus): boolean {
  return status === "COMPLETED" || status === "CANCELLED";
}
