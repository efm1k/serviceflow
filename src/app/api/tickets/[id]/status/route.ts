import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getNotificationService } from "@/lib/notifications/service";
import { json, handleRouteError } from "@/lib/http/responses";
import { changeTicketStatus } from "@/server/tickets";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();
    const ticket = await changeTicketStatus(
      prisma,
      actor,
      id,
      body,
      getNotificationService(prisma),
    );
    return json(ticket);
  } catch (error) {
    return handleRouteError(error);
  }
}
