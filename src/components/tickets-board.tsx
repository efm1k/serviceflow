"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, EmptyState, Field, PageHeader, Skeleton, inputClass } from "@/components/ui";
import { PriorityBadge, SlaBadge, StatusBadge } from "@/components/badges";
import { PRIORITY_LABELS, SLA_STATE_LABELS, STATUS_LABELS } from "@/domain/labels";

type TicketRow = {
  id: string;
  number: string;
  title: string;
  organization: { name: string };
  site: { name: string };
  category: { name: string };
  priority: keyof typeof PRIORITY_LABELS;
  priorityLabel: string;
  status: keyof typeof STATUS_LABELS;
  statusLabel: string;
  assignedTo: { name: string } | null;
  sla: { state: keyof typeof SLA_STATE_LABELS; badge: string };
  createdAt: string;
};

type Lookups = {
  organizations: Array<{ id: string; name: string }>;
  sites: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string }>;
  technicians: Array<{ id: string; name: string }>;
};

export function TicketsBoard() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [rows, setRows] = useState<TicketRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(12);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => searchParams.toString(), [searchParams]);
  const page = Number(searchParams.get("page") ?? "1");

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== "page") next.delete("page");
      router.replace(`${pathname}?${next.toString()}`);
    },
    [pathname, router, searchParams],
  );

  function resetFilters() {
    router.replace(pathname);
  }

  useEffect(() => {
    fetch("/api/lookups")
      .then((res) => res.json())
      .then(setLookups)
      .catch(() => setLookups({ organizations: [], sites: [], categories: [], technicians: [] }));
  }, []);

  useEffect(() => {
    setRows(null);
    fetch(`/api/tickets?${query}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Ошибка загрузки");
        setRows(data.items);
        setTotal(data.total);
        setPageSize(data.pageSize);
      })
      .catch((err: Error) => setError(err.message));
  }, [query]);

  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <PageHeader
        title="Заявки"
        description="Поиск, фильтры и сортировка сохраняются в адресе страницы"
        actions={
          <Link href="/tickets/new">
            <Button>Создать заявку</Button>
          </Link>
        }
      />
      <form
        className="mb-4 grid gap-3 rounded-lg border border-line bg-card p-4 md:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setParam("q", String(form.get("q") ?? ""));
        }}
      >
        <Field label="Поиск" htmlFor="q">
          <input
            id="q"
            name="q"
            defaultValue={searchParams.get("q") ?? ""}
            placeholder="Номер, название, объект…"
            className={inputClass()}
          />
        </Field>
        <Field label="Статус" htmlFor="status">
          <select
            id="status"
            className={inputClass()}
            value={searchParams.get("status") ?? ""}
            onChange={(e) => setParam("status", e.target.value)}
          >
            <option value="">Все</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Приоритет" htmlFor="priority">
          <select
            id="priority"
            className={inputClass()}
            value={searchParams.get("priority") ?? ""}
            onChange={(e) => setParam("priority", e.target.value)}
          >
            <option value="">Все</option>
            {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="SLA" htmlFor="slaState">
          <select
            id="slaState"
            className={inputClass()}
            value={searchParams.get("slaState") ?? ""}
            onChange={(e) => setParam("slaState", e.target.value)}
          >
            <option value="">Все</option>
            {Object.entries(SLA_STATE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Организация" htmlFor="organizationId">
          <select
            id="organizationId"
            className={inputClass()}
            value={searchParams.get("organizationId") ?? ""}
            onChange={(e) => setParam("organizationId", e.target.value)}
          >
            <option value="">Все</option>
            {lookups?.organizations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Объект" htmlFor="siteId">
          <select
            id="siteId"
            className={inputClass()}
            value={searchParams.get("siteId") ?? ""}
            onChange={(e) => setParam("siteId", e.target.value)}
          >
            <option value="">Все</option>
            {lookups?.sites.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Категория" htmlFor="categoryId">
          <select
            id="categoryId"
            className={inputClass()}
            value={searchParams.get("categoryId") ?? ""}
            onChange={(e) => setParam("categoryId", e.target.value)}
          >
            <option value="">Все</option>
            {lookups?.categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Исполнитель" htmlFor="technicianId">
          <select
            id="technicianId"
            className={inputClass()}
            value={searchParams.get("technicianId") ?? ""}
            onChange={(e) => setParam("technicianId", e.target.value)}
          >
            <option value="">Все</option>
            {lookups?.technicians.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-end gap-2 md:col-span-4">
          <Button type="submit">Искать</Button>
          <Button type="button" variant="secondary" onClick={resetFilters}>
            Сбросить фильтры
          </Button>
        </div>
      </form>

      {error ? <EmptyState title="Ошибка" description={error} /> : null}
      {rows === null && !error ? <Skeleton className="h-64" /> : null}
      {rows && rows.length === 0 ? (
        <EmptyState title="Заявок нет" description="Измените фильтры или создайте новую заявку." />
      ) : null}
      {rows && rows.length > 0 ? (
        <div className="table-wrap rounded-lg border border-line bg-card">
          <table className="min-w-[960px] w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas text-muted">
              <tr>
                {[
                  ["number", "Номер"],
                  ["createdAt", "Создана"],
                  ["", "Название"],
                  ["", "Организация"],
                  ["", "Объект"],
                  ["", "Категория"],
                  ["priority", "Приоритет"],
                  ["status", "Статус"],
                  ["", "Исполнитель"],
                  ["dueAt", "SLA"],
                ].map(([key, label]) => (
                  <th key={label} className="px-3 py-2 font-medium">
                    {key ? (
                      <button
                        type="button"
                        className="hover:text-ink"
                        onClick={() => {
                          const current = searchParams.get("sort");
                          const order = searchParams.get("order") === "asc" ? "desc" : "asc";
                          setParam("sort", key);
                          if (current === key) setParam("order", order);
                        }}
                      >
                        {label}
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0 hover:bg-canvas/70">
                  <td className="px-3 py-2 font-mono">
                    <Link className="text-accent-strong" href={`/tickets/${row.number}`}>
                      {row.number}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-muted">
                    {new Date(row.createdAt).toLocaleString("ru-RU")}
                  </td>
                  <td className="px-3 py-2">{row.title}</td>
                  <td className="px-3 py-2">{row.organization.name}</td>
                  <td className="px-3 py-2">{row.site.name}</td>
                  <td className="px-3 py-2">{row.category.name}</td>
                  <td className="px-3 py-2">
                    <PriorityBadge priority={row.priority} label={row.priorityLabel} />
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={row.status} label={row.statusLabel} />
                  </td>
                  <td className="px-3 py-2">{row.assignedTo?.name ?? "—"}</td>
                  <td className="px-3 py-2">
                    <SlaBadge state={row.sla.state} text={row.sla.badge} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {rows && total > pageSize ? (
        <div className="mt-4 flex items-center gap-3 text-sm">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setParam("page", String(page - 1))}
          >
            Назад
          </Button>
          <span className="text-muted">
            Стр. {page} из {pages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= pages}
            onClick={() => setParam("page", String(page + 1))}
          >
            Вперёд
          </Button>
        </div>
      ) : null}
    </div>
  );
}
