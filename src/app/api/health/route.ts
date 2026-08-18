import { prisma } from "@/lib/prisma";
import { json } from "@/lib/http/responses";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return json({ ok: true });
  } catch {
    return json({ ok: false }, 503);
  }
}
