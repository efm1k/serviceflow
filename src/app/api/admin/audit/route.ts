import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { json, handleRouteError } from "@/lib/http/responses";
import { listAudit } from "@/server/admin";

export async function GET(request: Request) {
  try {
    const actor = await requireActor();
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const data = await listAudit(prisma, actor, page);
    return json(data);
  } catch (error) {
    return handleRouteError(error);
  }
}
