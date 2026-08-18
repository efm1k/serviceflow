import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getNotificationService } from "@/lib/notifications/service";
import { json, handleRouteError } from "@/lib/http/responses";
import { addComment, listCommentsForActor } from "@/server/comments";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const comments = await listCommentsForActor(prisma, actor, id);
    return json({ items: comments });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();
    const ticket = await addComment(prisma, actor, id, body, getNotificationService(prisma));
    return json(ticket, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
