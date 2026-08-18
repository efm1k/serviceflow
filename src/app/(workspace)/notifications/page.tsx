"use client";

import { useEffect, useState } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui";

type Item = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  ticketId: string | null;
};

export default function NotificationsPage() {
  const [items, setItems] = useState<Item[] | null>(null);

  async function load() {
    const res = await fetch("/api/notifications");
    const data = await res.json();
    setItems(data.items ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function markRead(id: string) {
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await load();
  }

  return (
    <div>
      <PageHeader title="Уведомления" description="Внутренний канал. Email и мессенджеры в demo не подключены." />
      {!items ? <Skeleton className="h-40" /> : null}
      {items && items.length === 0 ? (
        <EmptyState title="Нет уведомлений" description="Когда появится событие по заявке, оно отобразится здесь." />
      ) : null}
      <ul className="space-y-3">
        {items?.map((item) => (
          <li key={item.id} className="rounded-lg border border-line bg-card p-4">
            <p className="font-medium text-ink">{item.title}</p>
            <p className="mt-1 text-sm text-muted">{item.body}</p>
            <p className="mt-2 text-xs text-muted">{new Date(item.createdAt).toLocaleString("ru-RU")}</p>
            {!item.readAt ? (
              <button type="button" className="mt-2 text-sm text-accent-strong" onClick={() => markRead(item.id)}>
                Отметить прочитанным
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
