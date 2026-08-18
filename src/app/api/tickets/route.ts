import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getNotificationService } from "@/lib/notifications/service";
import { json, handleRouteError } from "@/lib/http/responses";
import { createTicket, listTickets } from "@/server/tickets";

export async function GET(request: Request) {
  try {
    const actor = await requireActor();
    const url = new URL(request.url);
    const result = await listTickets(prisma, actor, Object.fromEntries(url.searchParams));
    return json(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const ticket = await createTicket(prisma, actor, body, getNotificationService(prisma));
    return json(ticket, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
