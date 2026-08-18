import { getCurrentActor } from "@/lib/auth/current-user";
import { ROLE_LABELS } from "@/domain/labels";
import { json, handleRouteError } from "@/lib/http/responses";
import { unreadCount } from "@/server/notifications";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    if (!actor) return json({ user: null }, 200);
    const unread = await unreadCount(prisma, actor);
    return json({
      user: {
        id: actor.id,
        email: actor.email,
        name: `${actor.firstName} ${actor.lastName}`.trim(),
        role: actor.role,
        roleLabel: ROLE_LABELS[actor.role],
        organizationIds: actor.organizationIds,
        unread,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
