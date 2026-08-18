import type { TicketPriority, TicketStatus } from "@prisma/client";

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  LOW: "Низкий",
  NORMAL: "Обычный",
  HIGH: "Высокий",
  CRITICAL: "Критический",
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  NEW: "Новая заявка",
  TRIAGE: "Первичная обработка",
  ASSIGNED: "Назначение исполнителя",
  DIAGNOSTICS: "Диагностика",
  AWAITING_APPROVAL: "Согласование работ",
  IN_PROGRESS: "Выполнение",
  QUALITY_CHECK: "Проверка результата",
  WAITING_CLIENT: "Ожидает клиента",
  COMPLETED: "Закрыта",
  REOPENED: "Возвращена на доработку",
  CANCELLED: "Отменена",
};

export const ROLE_LABELS = {
  CLIENT: "Клиент",
  DISPATCHER: "Диспетчер",
  TECHNICIAN: "Исполнитель",
  ADMIN: "Администратор",
} as const;

export const SLA_STATE_LABELS = {
  ON_TRACK: "В сроке",
  NEAR_BREACH: "Близко к нарушению",
  OVERDUE: "Просрочена",
  FULFILLED: "Соблюдена",
} as const;

export type SlaStateLabel = keyof typeof SLA_STATE_LABELS;
