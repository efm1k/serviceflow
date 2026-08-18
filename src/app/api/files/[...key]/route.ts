import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getStorage } from "@/lib/storage/provider";
import { getAttachmentForActor } from "@/server/attachments";
import { handleRouteError } from "@/lib/http/responses";
import { notFound } from "@/domain/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  try {
    const actor = await requireActor();
    const { key } = await context.params;
    const storageKey = key.join("/");
    await getAttachmentForActor(prisma, actor, storageKey);
    const file = await getStorage().get(storageKey);
    if (!file) throw notFound("Файл не найден");
    return new Response(new Uint8Array(file.buffer), {
      headers: {
        "Content-Type": file.mimeType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
