import { clearSessionCookie } from "@/lib/auth/cookie";
import { json, handleRouteError } from "@/lib/http/responses";

export async function POST() {
  try {
    await clearSessionCookie();
    return json({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
