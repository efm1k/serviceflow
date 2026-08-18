import type { PrismaClient } from "@prisma/client";
import { badRequest, forbidden, notFound } from "@/domain/errors";
import { assertTicketAccess, isStaff, type Actor } from "@/domain/rbac";
import { ticketScopeWhere } from "@/domain/scope";
import {
  ALLOWED_UPLOAD_TYPES,
  MAX_UPLOAD_BYTES,
  sanitizeOriginalName,
  sniffMime,
  type StorageProvider,
} from "@/lib/storage/provider";
import { writeAudit } from "@/server/audit";
import { serializeTicketDetail, ticketDetailInclude, type TicketDetailRecord } from "@/server/serialize";

export async function addAttachment(
  db: PrismaClient,
  actor: Actor,
  ticketId: string,
  file: { buffer: Buffer; name: string; declaredType?: string },
  storage: StorageProvider,
) {
  if (file.buffer.byteLength === 0) throw badRequest("Файл пустой");
  if (file.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw badRequest("Файл слишком большой (макс. 8 МБ)");
  }
  const mime = sniffMime(file.buffer, file.declaredType);
  if (!mime || !ALLOWED_UPLOAD_TYPES.has(mime)) {
    throw badRequest("Допустимы изображения, PDF и текстовые документы");
  }

  const ticket = await db.ticket.findFirst({
    where: { id: ticketId, ...ticketScopeWhere(actor) },
  });
  if (!ticket) throw notFound("Заявка не найдена");
  assertTicketAccess(actor, ticket);
  if (actor.role === "CLIENT" && ticket.createdById !== actor.id && !actor.organizationIds.includes(ticket.organizationId)) {
    throw forbidden("Нет доступа");
  }

  const stored = await storage.put(file.buffer, mime, file.name);
  const originalName = sanitizeOriginalName(file.name);

  const updated = await db.$transaction(async (tx) => {
    await tx.ticketAttachment.create({
      data: {
        ticketId: ticket.id,
        uploadedById: actor.id,
        originalName,
        storageKey: stored.key,
        mimeType: mime,
        byteSize: file.buffer.byteLength,
      },
    });
    await writeAudit(tx, actor, "ticket.attachment_added", "Ticket", ticket.id, {
      mimeType: mime,
      byteSize: file.buffer.byteLength,
    });
    return tx.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      include: ticketDetailInclude,
    });
  });

  return serializeTicketDetail(updated as TicketDetailRecord, actor);
}

export async function getAttachmentForActor(
  db: PrismaClient,
  actor: Actor,
  key: string,
) {
  if (!key || key.includes("..")) throw badRequest("Некорректный ключ файла");
  const attachment = await db.ticketAttachment.findFirst({
    where: { storageKey: key },
    include: { ticket: true },
  });
  if (!attachment) throw notFound("Файл не найден");
  assertTicketAccess(actor, attachment.ticket);
  if (!isStaff(actor) && actor.role === "CLIENT") {
    assertTicketAccess(actor, attachment.ticket);
  }
  return attachment;
}
