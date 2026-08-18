import type { NotificationChannel, PrismaClient } from "@prisma/client";
import {
  createNotificationProvider,
  type NotificationProvider,
} from "@/lib/notifications/providers";

export type NotifyInput = {
  userId: string;
  ticketId?: string | null;
  title: string;
  body: string;
  channel?: NotificationChannel;
};

export class NotificationService {
  constructor(
    private readonly db: PrismaClient,
    private readonly provider: NotificationProvider,
  ) {}

  async notify(input: NotifyInput): Promise<void> {
    const user = await this.db.user.findUnique({
      where: { id: input.userId },
      select: { id: true },
    });
    if (!user) return;

    await this.db.notification.create({
      data: {
        userId: user.id,
        ticketId: input.ticketId ?? null,
        title: input.title,
        body: input.body,
        channel: input.channel ?? "IN_APP",
      },
    });

    await this.provider.send({
      userId: user.id,
      title: input.title,
      body: input.body,
    });
  }
}

let singleton: NotificationService | null = null;

export function getNotificationService(db: PrismaClient): NotificationService {
  if (!singleton) {
    singleton = new NotificationService(db, createNotificationProvider());
  }
  return singleton;
}
