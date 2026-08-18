import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { getDashboard } from "@/server/dashboard";

export async function GET() {
  try {
    const actor = await requireActor();
    const data = await getDashboard(prisma, actor);
    return json(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
