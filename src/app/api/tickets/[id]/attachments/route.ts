import { requireActor } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getStorage } from "@/lib/storage/provider";
import { json, handleRouteError } from "@/lib/http/responses";
import { addAttachment } from "@/server/attachments";
import { badRequest } from "@/domain/errors";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireActor();
    const { id } = await context.params;
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw badRequest("Файл не передан");
    const buffer = Buffer.from(await file.arrayBuffer());
    const ticket = await addAttachment(
      prisma,
      actor,
      id,
      { buffer, name: file.name, declaredType: file.type },
      getStorage(),
    );
    return json(ticket, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
