import type { PrismaClient } from "@prisma/client";
import type { Actor } from "@/domain/rbac";

export async function listNotifications(db: PrismaClient, actor: Actor) {
  return db.notification.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
}

export async function markNotificationRead(db: PrismaClient, actor: Actor, id: string) {
  const existing = await db.notification.findFirst({
    where: { id, userId: actor.id },
  });
  if (!existing) return null;
  return db.notification.update({
    where: { id },
    data: { readAt: existing.readAt ?? new Date() },
  });
}

export async function unreadCount(db: PrismaClient, actor: Actor) {
  return db.notification.count({
    where: { userId: actor.id, readAt: null },
  });
}
