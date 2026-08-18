import type { PrismaClient } from "@prisma/client";
import type { Actor } from "@/domain/rbac";
import { unauthorized } from "@/domain/errors";
import { prisma } from "@/lib/prisma";
import { readSessionCookie } from "@/lib/auth/cookie";
import { verifySessionToken } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
export { hashPassword, verifyPassword } from "@/lib/auth/password";

export async function loadActorById(db: PrismaClient, userId: string): Promise<Actor | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { memberships: { select: { organizationId: true } } },
  });
  if (!user || !user.isActive) return null;
  return {
    id: user.id,
    role: user.role,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    isActive: user.isActive,
    organizationIds: user.memberships.map((item) => item.organizationId),
  };
}

export async function getCurrentActor(db: PrismaClient = prisma): Promise<Actor | null> {
  const token = await readSessionCookie();
  const payload = verifySessionToken(token, getEnv().AUTH_SECRET);
  if (!payload) return null;
  return loadActorById(db, payload.userId);
}

export async function requireActor(db: PrismaClient = prisma): Promise<Actor> {
  const actor = await getCurrentActor(db);
  if (!actor) throw unauthorized();
  return actor;
}
