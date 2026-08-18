import { Prisma, type PrismaClient } from "@prisma/client";
import type { Actor } from "@/domain/rbac";

export async function writeAudit(
  tx: PrismaClient | Prisma.TransactionClient,
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string,
  metadata?: Prisma.InputJsonValue,
) {
  await tx.auditLog.create({
    data: {
      actorId: actor.id,
      action,
      entityType,
      entityId,
      metadata: metadata ?? Prisma.JsonNull,
    },
  });
}
