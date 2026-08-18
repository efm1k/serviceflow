import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isDemoModeEnabled, isDemoPersonaKey } from "@/lib/auth/demo";
import { setSessionCookie } from "@/lib/auth/cookie";
import { json, handleRouteError } from "@/lib/http/responses";
import { forbidden, notFound } from "@/domain/errors";

export async function POST(request: Request) {
  try {
    if (!isDemoModeEnabled()) {
      throw forbidden("Demo Mode выключен");
    }
    const body = z.object({ key: z.string() }).parse(await request.json());
    if (!isDemoPersonaKey(body.key)) {
      throw notFound("Неизвестная demo-персона");
    }
    const username =
      body.key === "client"
        ? "maria.smirnova"
        : body.key === "dispatcher"
          ? "elena.orlova"
          : body.key === "technician"
            ? "alexandr.morozov"
            : "demo.admin";
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user || !user.isActive) throw notFound("Demo-пользователь не найден");
    await setSessionCookie(user.id, "DEMO");
    return json({ ok: true, role: user.role });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function GET() {
  return NextResponse.json({ error: "Метод не поддерживается" }, { status: 405 });
}
