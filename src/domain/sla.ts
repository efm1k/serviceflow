import type { TicketPriority, TicketStatus } from "@prisma/client";
import { isResolvedStatus } from "@/domain/status";

export type SlaState = "ON_TRACK" | "NEAR_BREACH" | "OVERDUE" | "FULFILLED";

export type SlaPolicyInput = {
  firstResponseMinutes: number;
  resolutionMinutes: number;
  nearBreachMinutes: number;
};

export type TicketSlaInput = {
  createdAt: Date;
  status: TicketStatus;
  dueAt: Date | null;
  firstResponseDueAt: Date | null;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
};

export function addMinutes(from: Date, minutes: number): Date {
  return new Date(from.getTime() + minutes * 60_000);
}

export function computeSlaDeadlines(createdAt: Date, policy: SlaPolicyInput) {
  return {
    firstResponseDueAt: addMinutes(createdAt, policy.firstResponseMinutes),
    dueAt: addMinutes(createdAt, policy.resolutionMinutes),
  };
}

export function remainingMs(deadline: Date | null, now: Date): number | null {
  if (!deadline) return null;
  return deadline.getTime() - now.getTime();
}

export function isNearBreach(deadline: Date | null, now: Date, nearBreachMinutes: number): boolean {
  if (!deadline) return false;
  const remaining = deadline.getTime() - now.getTime();
  return remaining > 0 && remaining <= nearBreachMinutes * 60_000;
}

export function isOverdue(deadline: Date | null, now: Date): boolean {
  if (!deadline) return false;
  return now.getTime() > deadline.getTime();
}

export function computeSlaState(
  ticket: TicketSlaInput,
  now: Date,
  nearBreachMinutes: number,
): SlaState {
  if (isResolvedStatus(ticket.status)) {
    const resolutionDeadline = ticket.dueAt;
    if (ticket.resolvedAt && resolutionDeadline && ticket.resolvedAt.getTime() <= resolutionDeadline.getTime()) {
      return "FULFILLED";
    }
    if (ticket.status === "CANCELLED") {
      return ticket.dueAt && ticket.resolvedAt && ticket.resolvedAt.getTime() > ticket.dueAt.getTime()
        ? "OVERDUE"
        : "FULFILLED";
    }
    return ticket.dueAt && ticket.resolvedAt && ticket.resolvedAt.getTime() > ticket.dueAt.getTime()
      ? "OVERDUE"
      : "FULFILLED";
  }

  const firstResponsePending = !ticket.firstResponseAt;
  const firstOverdue = firstResponsePending && isOverdue(ticket.firstResponseDueAt, now);
  const resolutionOverdue = isOverdue(ticket.dueAt, now);
  if (firstOverdue || resolutionOverdue) return "OVERDUE";

  const firstNear =
    firstResponsePending && isNearBreach(ticket.firstResponseDueAt, now, nearBreachMinutes);
  const resolutionNear = isNearBreach(ticket.dueAt, now, nearBreachMinutes);
  if (firstNear || resolutionNear) return "NEAR_BREACH";

  return "ON_TRACK";
}

export function formatDuration(ms: number): string {
  const sign = ms < 0 ? "-" : "";
  const abs = Math.abs(ms);
  const totalMinutes = Math.floor(abs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  if (days > 0) return `${sign}${days}д ${String(restHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return `${sign}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function slaBadgeText(state: SlaState, dueAt: Date | null, now: Date): string {
  if (!dueAt) return "SLA не задан";
  if (state === "FULFILLED") return "SLA соблюдён";
  const remaining = dueAt.getTime() - now.getTime();
  if (state === "OVERDUE") return `Просрочено ${formatDuration(remaining)}`;
  return `${formatDuration(remaining)} до дедлайна`;
}

export const DEFAULT_SLA_BY_PRIORITY: Record<TicketPriority, SlaPolicyInput & { name: string }> = {
  CRITICAL: {
    name: "Критический",
    firstResponseMinutes: 30,
    resolutionMinutes: 4 * 60,
    nearBreachMinutes: 20,
  },
  HIGH: {
    name: "Высокий",
    firstResponseMinutes: 2 * 60,
    resolutionMinutes: 8 * 60,
    nearBreachMinutes: 45,
  },
  NORMAL: {
    name: "Обычный",
    firstResponseMinutes: 8 * 60,
    resolutionMinutes: 2 * 8 * 60,
    nearBreachMinutes: 120,
  },
  LOW: {
    name: "Низкий",
    firstResponseMinutes: 24 * 60,
    resolutionMinutes: 5 * 8 * 60,
    nearBreachMinutes: 240,
  },
};
