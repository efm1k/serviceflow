import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getNotificationService } from "@/lib/notifications/service";
import { json, handleRouteError } from "@/lib/http/responses";
import { confirmOrReopen } from "@/server/tickets";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = (await request.json()) as { action?: string };
    const action = body.action === "reopen" ? "reopen" : "confirm";
    const ticket = await confirmOrReopen(
      prisma,
      actor,
      id,
      action,
      getNotificationService(prisma),
    );
    return json(ticket);
  } catch (error) {
    return handleRouteError(error);
  }
}
