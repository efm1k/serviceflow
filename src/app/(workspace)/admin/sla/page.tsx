"use client";

import { useEffect, useState } from "react";
import { Button, Field, PageHeader, inputClass } from "@/components/ui";
import { PRIORITY_LABELS } from "@/domain/labels";

type Policy = {
  id: string;
  name: string;
  priority: keyof typeof PRIORITY_LABELS;
  firstResponseMinutes: number;
  resolutionMinutes: number;
  nearBreachMinutes: number;
};

export default function SlaPage() {
  const [items, setItems] = useState<Policy[]>([]);

  async function load() {
    const res = await fetch("/api/admin/sla");
    const data = await res.json();
    setItems(data.items ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <PageHeader title="SLA" description="Сроки первого ответа и решения по приоритету" />
      <div className="grid gap-4">
        {items.map((item) => (
          <form
            key={item.id}
            className="grid gap-3 rounded-lg border border-line bg-card p-4 md:grid-cols-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              await fetch("/api/admin/sla", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  id: item.id,
                  name: form.get("name"),
                  firstResponseMinutes: Number(form.get("firstResponseMinutes")),
                  resolutionMinutes: Number(form.get("resolutionMinutes")),
                  nearBreachMinutes: Number(form.get("nearBreachMinutes")),
                }),
              });
              await load();
            }}
          >
            <p className="md:col-span-4 font-medium">
              {PRIORITY_LABELS[item.priority]} · {item.name}
            </p>
            <Field label="Название" htmlFor={`name-${item.id}`}>
              <input id={`name-${item.id}`} name="name" defaultValue={item.name} className={inputClass()} />
            </Field>
            <Field label="Первый ответ, мин" htmlFor={`fr-${item.id}`}>
              <input
                id={`fr-${item.id}`}
                name="firstResponseMinutes"
                type="number"
                defaultValue={item.firstResponseMinutes}
                className={inputClass()}
              />
            </Field>
            <Field label="Решение, мин" htmlFor={`res-${item.id}`}>
              <input
                id={`res-${item.id}`}
                name="resolutionMinutes"
                type="number"
                defaultValue={item.resolutionMinutes}
                className={inputClass()}
              />
            </Field>
            <Field label="Порог near breach, мин" htmlFor={`nb-${item.id}`}>
              <input
                id={`nb-${item.id}`}
                name="nearBreachMinutes"
                type="number"
                defaultValue={item.nearBreachMinutes}
                className={inputClass()}
              />
            </Field>
            <div className="md:col-span-4">
              <Button type="submit">Сохранить</Button>
            </div>
          </form>
        ))}
      </div>
    </div>
  );
}
