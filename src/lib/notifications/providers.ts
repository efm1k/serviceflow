export type OutboundNotification = {
  userId: string;
  title: string;
  body: string;
};

export interface NotificationProvider {
  send(input: OutboundNotification): Promise<void>;
}

export class InAppNotificationProvider implements NotificationProvider {
  async send(): Promise<void> {
    // In-app records are persisted by NotificationService. No external channel.
  }
}

export class MockNotificationProvider implements NotificationProvider {
  public readonly sent: OutboundNotification[] = [];

  async send(input: OutboundNotification): Promise<void> {
    this.sent.push(input);
  }
}

export function createNotificationProvider(): NotificationProvider {
  return new InAppNotificationProvider();
}
