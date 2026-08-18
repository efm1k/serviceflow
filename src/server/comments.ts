import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { forbidden, notFound } from "@/domain/errors";
import {
  assertTicketAccess,
  canAddInternalComment,
  canAddPublicComment,
  canSeeInternalNotes,
  type Actor,
} from "@/domain/rbac";
import { ticketScopeWhere } from "@/domain/scope";
import { writeAudit } from "@/server/audit";
import { serializeTicketDetail, ticketDetailInclude, type TicketDetailRecord } from "@/server/serialize";
import type { NotificationService } from "@/lib/notifications/service";

const commentSchema = z.object({
  body: z.string().trim().min(2).max(2000),
  visibility: z.enum(["PUBLIC", "INTERNAL"]).default("PUBLIC"),
});

export async function addComment(
  db: PrismaClient,
  actor: Actor,
  ticketId: string,
  raw: unknown,
  notifications: NotificationService,
) {
  const input = commentSchema.parse(raw);
  if (input.visibility === "INTERNAL" && !canAddInternalComment(actor)) {
    throw forbidden("Внутренние заметки доступны только сотрудникам");
  }
  if (input.visibility === "PUBLIC" && !canAddPublicComment(actor)) {
    throw forbidden("Недостаточно прав для комментария");
  }
  if (actor.role === "CLIENT" && input.visibility !== "PUBLIC") {
    throw forbidden("Клиент может оставлять только публичные комментарии");
  }

  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, ...ticketScopeWhere(actor) },
  });
  if (!ticket) throw notFound("Заявка не найдена");
  assertTicketAccess(actor, ticket);

  const updated = await db.$transaction(async (tx) => {
    await tx.ticketComment.create({
      data: {
        ticketId: ticket.id,
        authorId: actor.id,
        body: input.body,
        visibility: input.visibility,
      },
    });
    if (!ticket.firstResponseAt && actor.role !== "CLIENT") {
      await tx.ticket.update({
        where: { id: ticket.id },
        data: { firstResponseAt: new Date() },
      });
    }
    await writeAudit(tx, actor, "ticket.comment_added", "Ticket", ticket.id, {
      visibility: input.visibility,
    });
    return tx.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      include: ticketDetailInclude,
    });
  });

  if (input.visibility === "PUBLIC" && actor.role === "CLIENT") {
    const staff = await db.user.findMany({
      where: {
        isActive: true,
        OR: [
          { role: { in: ["DISPATCHER", "ADMIN"] } },
          { id: ticket.assignedToId ?? "" },
        ],
      },
      select: { id: true },
    });
    await Promise.all(
      staff
        .filter((user) => user.id !== actor.id)
        .map((user) =>
          notifications.notify({
            userId: user.id,
            ticketId: ticket.id,
            title: `Клиент добавил комментарий · ${ticket.number}`,
            body: ticket.title,
          }),
        ),
    );
  }

  return serializeTicketDetail(updated as TicketDetailRecord, actor);
}

export async function listCommentsForActor(
  db: PrismaClient,
  actor: Actor,
  ticketId: string,
) {
  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, ...ticketScopeWhere(actor) },
  });
  if (!ticket) throw notFound("Заявка не найдена");
  assertTicketAccess(actor, ticket);

  const comments = await db.ticketComment.findMany({
    where: {
      ticketId,
      ...(canSeeInternalNotes(actor) ? {} : { visibility: "PUBLIC" }),
    },
    include: {
      author: { select: { id: true, firstName: true, lastName: true, role: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return comments.map((item) => ({
    id: item.id,
    body: item.body,
    visibility: item.visibility,
    createdAt: item.createdAt.toISOString(),
    author: {
      id: item.author.id,
      name: `${item.author.firstName} ${item.author.lastName}`.trim(),
      role: item.author.role,
    },
  }));
}
