import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { listNotifications, markNotificationRead } from "@/server/notifications";

export async function GET() {
  try {
    const actor = await requireActor();
    const items = await listNotifications(prisma, actor);
    return json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    const body = (await request.json()) as { id?: string };
    if (!body.id) return json({ error: "id обязателен" }, 400);
    const item = await markNotificationRead(prisma, actor, body.id);
    return json(item);
  } catch (error) {
    return handleRouteError(error);
  }
}
