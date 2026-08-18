import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { updateUserRole } from "@/server/admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const body = await request.json();
    const item = await updateUserRole(prisma, actor, id, body);
    return json(item);
  } catch (error) {
    return handleRouteError(error);
  }
}
