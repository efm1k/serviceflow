import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { addMaterialEntry } from "@/server/work";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();
    const ticket = await addMaterialEntry(prisma, actor, id, body);
    return json(ticket, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
