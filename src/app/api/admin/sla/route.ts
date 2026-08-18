import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { listSlaPolicies, updateSlaPolicy } from "@/server/admin";

export async function GET() {
  try {
    const actor = await requireActor();
    const items = await listSlaPolicies(prisma, actor);
    return json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const { id, ...rest } = body as { id: string };
    const item = await updateSlaPolicy(prisma, actor, id, rest);
    return json(item);
  } catch (error) {
    return handleRouteError(error);
  }
}
