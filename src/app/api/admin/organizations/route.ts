import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { createOrganization, listOrganizations } from "@/server/admin";

export async function GET() {
  try {
    const actor = await requireActor();
    const items = await listOrganizations(prisma, actor);
    return json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const item = await createOrganization(prisma, actor, body);
    return json(item, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
