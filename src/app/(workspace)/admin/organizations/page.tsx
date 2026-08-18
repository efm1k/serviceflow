"use client";

import { useEffect, useState } from "react";
import { Button, Field, PageHeader, inputClass } from "@/components/ui";

export default function OrganizationsPage() {
  const [items, setItems] = useState<Array<{ id: string; name: string; slug: string; isActive: boolean }>>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/organizations");
    const data = await res.json();
    if (!res.ok) setError(data.error ?? "Нет доступа");
    else setItems(data.items);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <PageHeader title="Организации" description="Заказчики, по которым изолируются заявки" />
      {error ? <p className="text-danger">{error}</p> : null}
      <div className="table-wrap rounded-lg border border-line bg-card">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line bg-canvas text-muted">
            <tr>
              <th className="px-3 py-2">Название</th>
              <th className="px-3 py-2">Код</th>
              <th className="px-3 py-2">Статус</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-line last:border-0">
                <td className="px-3 py-2">{item.name}</td>
                <td className="px-3 py-2 font-mono">{item.slug}</td>
                <td className="px-3 py-2">{item.isActive ? "Активна" : "Отключена"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        className="mt-5 grid max-w-lg gap-3 rounded-lg border border-line bg-card p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          await fetch("/api/admin/organizations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: form.get("name"), slug: form.get("slug") }),
          });
          event.currentTarget.reset();
          await load();
        }}
      >
        <h2 className="font-medium">Добавить организацию</h2>
        <Field label="Название" htmlFor="name">
          <input id="name" name="name" required className={inputClass()} />
        </Field>
        <Field label="Код" htmlFor="slug" hint="латиница и дефис">
          <input id="slug" name="slug" required className={inputClass()} />
        </Field>
        <Button type="submit">Создать</Button>
      </form>
    </div>
  );
}
