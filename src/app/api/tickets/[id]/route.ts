import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { getTicket } from "@/server/tickets";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const ticket = await getTicket(prisma, actor, id);
    return json(ticket);
  } catch (error) {
    return handleRouteError(error);
  }
}
