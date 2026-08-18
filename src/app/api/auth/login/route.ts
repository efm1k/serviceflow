import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth/cookie";
import { verifyPassword } from "@/lib/auth/password";
import { json, handleRouteError } from "@/lib/http/responses";
import { unauthorized } from "@/domain/errors";

export async function POST(request: Request) {
  try {
    const body = z
      .object({
        email: z.string().email(),
        password: z.string().min(8),
      })
      .parse(await request.json());
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user || !user.isActive || !user.passwordHash) {
      throw unauthorized("Неверный email или пароль");
    }
    const ok = await verifyPassword(body.password, user.passwordHash);
    if (!ok) throw unauthorized("Неверный email или пароль");
    await setSessionCookie(user.id, "CREDENTIALS");
    return json({ ok: true, role: user.role });
  } catch (error) {
    return handleRouteError(error);
  }
}
