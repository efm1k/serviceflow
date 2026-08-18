"use client";

import { useEffect, useState } from "react";
import { PageHeader, Skeleton } from "@/components/ui";

type Row = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { firstName: string; lastName: string };
};

export default function AuditPage() {
  const [items, setItems] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    fetch("/api/admin/audit")
      .then((res) => res.json())
      .then((data) => {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
      });
  }, []);

  return (
    <div>
      <PageHeader title="Журнал аудита" description={`${total} событий. Append-only, без чувствительных данных.`} />
      {!items ? <Skeleton className="h-64" /> : (
        <div className="table-wrap rounded-lg border border-line bg-card">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="border-b border-line bg-canvas text-muted">
              <tr>
                <th className="px-3 py-2">Время</th>
                <th className="px-3 py-2">Актор</th>
                <th className="px-3 py-2">Действие</th>
                <th className="px-3 py-2">Сущность</th>
                <th className="px-3 py-2">ID</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 font-mono text-xs">
                    {new Date(item.createdAt).toLocaleString("ru-RU")}
                  </td>
                  <td className="px-3 py-2">
                    {item.actor.firstName} {item.actor.lastName}
                  </td>
                  <td className="px-3 py-2">{item.action}</td>
                  <td className="px-3 py-2">{item.entityType}</td>
                  <td className="px-3 py-2 font-mono text-xs">{item.entityId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
