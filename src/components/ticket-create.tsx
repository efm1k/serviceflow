"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Button, Field, PageHeader, inputClass } from "@/components/ui";
import { PRIORITY_LABELS } from "@/domain/labels";

const schema = z.object({
  organizationId: z.string().optional(),
  siteId: z.string().min(1, "Выберите объект"),
  categoryId: z.string().min(1, "Выберите категорию"),
  title: z.string().min(8, "Слишком короткое название"),
  description: z.string().min(12, "Опишите проблему подробнее"),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "CRITICAL"]),
});

type FormValues = z.infer<typeof schema>;

type Lookups = {
  organizations: Array<{ id: string; name: string }>;
  sites: Array<{ id: string; name: string; organizationId: string; address: string }>;
  categories: Array<{ id: string; name: string }>;
};

export function TicketCreateForm() {
  const router = useRouter();
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { priority: "NORMAL", title: "", description: "" },
  });
  const orgId = form.watch("organizationId");
  const sites = useMemo(
    () => lookups?.sites.filter((site) => !orgId || site.organizationId === orgId) ?? [],
    [lookups, orgId],
  );

  useEffect(() => {
    fetch("/api/lookups")
      .then((res) => res.json())
      .then(setLookups);
  }, []);

  async function onSubmit(values: FormValues) {
    setServerError(null);
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setServerError(data.error ?? "Не удалось создать заявку");
      return;
    }
    router.push(`/tickets/${data.number}`);
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Новая заявка" description="Клиент описывает проблему по объекту своей организации" />
      <form className="grid gap-4 rounded-lg border border-line bg-card p-5" onSubmit={form.handleSubmit(onSubmit)}>
        {lookups && lookups.organizations.length > 1 ? (
          <Field label="Организация" htmlFor="organizationId">
            <select id="organizationId" className={inputClass()} {...form.register("organizationId")}>
              <option value="">Выберите</option>
              {lookups.organizations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label="Объект" htmlFor="siteId">
          <select id="siteId" className={inputClass()} {...form.register("siteId")}>
            <option value="">Выберите объект</option>
            {sites.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} — {item.address}
              </option>
            ))}
          </select>
          {form.formState.errors.siteId ? (
            <p className="text-xs text-danger">{form.formState.errors.siteId.message}</p>
          ) : null}
        </Field>
        <Field label="Категория" htmlFor="categoryId">
          <select id="categoryId" className={inputClass()} {...form.register("categoryId")}>
            <option value="">Выберите категорию</option>
            {lookups?.categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Приоритет" htmlFor="priority">
          <select id="priority" className={inputClass()} {...form.register("priority")}>
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Название" htmlFor="title">
          <input id="title" className={inputClass()} {...form.register("title")} />
        </Field>
        <Field label="Описание" htmlFor="description">
          <textarea id="description" rows={6} className={inputClass()} {...form.register("description")} />
        </Field>
        {serverError ? (
          <p className="text-sm text-danger" role="alert">
            {serverError}
          </p>
        ) : null}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Создание…" : "Создать заявку"}
        </Button>
      </form>
    </div>
  );
}
