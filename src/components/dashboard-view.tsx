"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, EmptyState, PageHeader, Skeleton } from "@/components/ui";

type DashboardData = {
  kpis: {
    open: number;
    createdNew: number;
    inProgress: number;
    overdue: number;
    critical: number;
    completedPeriod: number;
  };
  byStatus: Array<{ status: string; label: string; count: number }>;
  byPriority: Array<{ priority: string; label: string; count: number }>;
  technicianLoad: Array<{ id: string; name: string; openCount: number }>;
  recentEvents: Array<{ id: string; action: string; actor: string; at: string; entityId: string }>;
};

const KPI = [
  { key: "open", label: "Открытые" },
  { key: "createdNew", label: "Новые" },
  { key: "inProgress", label: "В работе" },
  { key: "overdue", label: "Просроченные SLA" },
  { key: "critical", label: "Критические" },
  { key: "completedPeriod", label: "Закрыты за 7 дней" },
] as const;

export function DashboardView() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Ошибка загрузки");
        setData(json);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return <EmptyState title="Не удалось загрузить дашборд" description={error} />;
  }
  if (!data) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  const maxStatus = Math.max(1, ...data.byStatus.map((item) => item.count));
  const maxLoad = Math.max(1, ...data.technicianLoad.map((item) => item.openCount));

  return (
    <div>
      <PageHeader
        title="Дашборд"
        description="Очередь заявок, SLA и загрузка исполнителей"
        actions={
          <Link href="/tickets" className="text-sm text-accent-strong">
            Все заявки
          </Link>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {KPI.map((item) => (
          <Card key={item.key}>
            <p className="text-sm text-muted">{item.label}</p>
            <p className="mt-2 font-mono text-3xl font-medium text-ink">{data.kpis[item.key]}</p>
          </Card>
        ))}
      </div>
      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold text-ink">Заявки по статусам</h2>
          <ul className="mt-3 space-y-2">
            {data.byStatus
              .filter((item) => item.count > 0)
              .map((item) => (
                <li key={item.status}>
                  <div className="flex justify-between text-sm">
                    <span>{item.label}</span>
                    <span className="font-mono text-muted">{item.count}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-canvas">
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${(item.count / maxStatus) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
          </ul>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold text-ink">Открытые по приоритету</h2>
          <ul className="mt-3 space-y-2">
            {data.byPriority.map((item) => (
              <li key={item.priority} className="flex justify-between text-sm">
                <span>{item.label}</span>
                <span className="font-mono">{item.count}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold text-ink">Загрузка исполнителей</h2>
          <ul className="mt-3 space-y-3">
            {data.technicianLoad.map((item) => (
              <li key={item.id}>
                <div className="flex justify-between text-sm">
                  <span>{item.name}</span>
                  <span className="font-mono text-muted">{item.openCount}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-canvas">
                  <div
                    className="h-full bg-accent-strong"
                    style={{ width: `${(item.openCount / maxLoad) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold text-ink">Последние события</h2>
          {data.recentEvents.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Нет событий для этой роли.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.recentEvents.map((item) => (
                <li key={item.id} className="border-b border-line pb-2 text-sm last:border-0">
                  <p className="text-ink">{item.action}</p>
                  <p className="text-xs text-muted">
                    {item.actor} · {new Date(item.at).toLocaleString("ru-RU")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
