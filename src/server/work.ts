import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { forbidden, notFound } from "@/domain/errors";
import { assertTicketAccess, canAddWorkLog, canSeeInternalNotes, type Actor } from "@/domain/rbac";
import { ticketScopeWhere } from "@/domain/scope";
import { writeAudit } from "@/server/audit";
import { serializeTicketDetail, ticketDetailInclude, type TicketDetailRecord } from "@/server/serialize";

const workSchema = z.object({
  description: z.string().trim().min(4).max(400),
  durationHours: z.coerce.number().positive().max(24),
});

const materialSchema = z.object({
  name: z.string().trim().min(2).max(160),
  quantity: z.coerce.number().positive().max(10_000),
  unit: z.string().trim().min(1).max(24),
});

export async function addWorkEntry(db: PrismaClient, actor: Actor, ticketId: string, raw: unknown) {
  if (!canAddWorkLog(actor)) throw forbidden("Добавлять работы может исполнитель или диспетчер");
  const input = workSchema.parse(raw);
  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, ...ticketScopeWhere(actor) },
  });
  if (!ticket) throw notFound("Заявка не найдена");
  assertTicketAccess(actor, ticket);
  if (actor.role === "TECHNICIAN" && ticket.assignedToId !== actor.id) {
    throw forbidden("Исполнитель может отчитываться только по своим заявкам");
  }

  const updated = await db.$transaction(async (tx) => {
    await tx.workEntry.create({
      data: {
        ticketId: ticket.id,
        description: input.description,
        durationHours: input.durationHours,
        performedById: actor.id,
      },
    });
    await writeAudit(tx, actor, "ticket.work_added", "Ticket", ticket.id, {
      durationHours: input.durationHours,
    });
    return tx.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      include: ticketDetailInclude,
    });
  });

  return serializeTicketDetail(updated as TicketDetailRecord, actor);
}

export async function addMaterialEntry(db: PrismaClient, actor: Actor, ticketId: string, raw: unknown) {
  if (!canAddWorkLog(actor) || !canSeeInternalNotes(actor)) {
    throw forbidden("Материалы доступны только сотрудникам");
  }
  const input = materialSchema.parse(raw);
  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, ...ticketScopeWhere(actor) },
  });
  if (!ticket) throw notFound("Заявка не найдена");
  assertTicketAccess(actor, ticket);

  const updated = await db.$transaction(async (tx) => {
    await tx.materialEntry.create({
      data: {
        ticketId: ticket.id,
        name: input.name,
        quantity: input.quantity,
        unit: input.unit,
        createdById: actor.id,
      },
    });
    await writeAudit(tx, actor, "ticket.material_added", "Ticket", ticket.id, {
      name: input.name,
    });
    return tx.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      include: ticketDetailInclude,
    });
  });

  return serializeTicketDetail(updated as TicketDetailRecord, actor);
}
