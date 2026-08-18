"use client";

import { useEffect, useState } from "react";
import { Button, Field, PageHeader, inputClass } from "@/components/ui";

export default function CategoriesPage() {
  const [items, setItems] = useState<Array<{ id: string; name: string; description: string }>>([]);

  async function load() {
    const res = await fetch("/api/admin/categories");
    const data = await res.json();
    setItems(data.items ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <PageHeader title="Категории" />
      <ul className="grid gap-3">
        {items.map((item) => (
          <li key={item.id} className="rounded-lg border border-line bg-card p-4">
            <p className="font-medium">{item.name}</p>
            <p className="text-sm text-muted">{item.description}</p>
          </li>
        ))}
      </ul>
      <form
        className="mt-5 grid max-w-lg gap-3 rounded-lg border border-line bg-card p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          await fetch("/api/admin/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: form.get("name"),
              slug: form.get("slug"),
              description: form.get("description"),
            }),
          });
          event.currentTarget.reset();
          await load();
        }}
      >
        <h2 className="font-medium">Новая категория</h2>
        <Field label="Название" htmlFor="name">
          <input id="name" name="name" required className={inputClass()} />
        </Field>
        <Field label="Код" htmlFor="slug">
          <input id="slug" name="slug" required className={inputClass()} />
        </Field>
        <Field label="Описание" htmlFor="description">
          <input id="description" name="description" required className={inputClass()} />
        </Field>
        <Button type="submit">Создать</Button>
      </form>
    </div>
  );
}
