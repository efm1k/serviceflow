import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { createCategory, listCategories } from "@/server/admin";

export async function GET() {
  try {
    const actor = await requireActor();
    const items = await listCategories(prisma, actor);
    return json({ items });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const item = await createCategory(prisma, actor, body);
    return json(item, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
