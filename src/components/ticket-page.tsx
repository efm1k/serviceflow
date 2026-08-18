"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, EmptyState, Field, Skeleton, inputClass } from "@/components/ui";
import { PriorityBadge, SlaBadge, StatusBadge } from "@/components/badges";
import { allowedTransitionsForRole } from "@/domain/status";
import { PRIORITY_LABELS, STATUS_LABELS } from "@/domain/labels";
import type { Role, TicketStatus } from "@prisma/client";

type TicketDetail = {
  id: string;
  number: string;
  title: string;
  description: string;
  organization: { name: string };
  site: { name: string; address: string };
  category: { name: string };
  createdBy: { name: string } | null;
  assignedTo: { id: string; name: string } | null;
  priority: keyof typeof PRIORITY_LABELS;
  priorityLabel: string;
  status: TicketStatus;
  statusLabel: string;
  sla: { state: string; badge: string; dueAt: string | null };
  createdAt: string;
  totalHours: number;
  comments: Array<{
    id: string;
    body: string;
    visibility: "PUBLIC" | "INTERNAL";
    createdAt: string;
    author: { name: string } | null;
  }>;
  workEntries: Array<{
    id: string;
    description: string;
    durationHours: number;
    createdAt: string;
    performedBy: { name: string } | null;
  }>;
  materials: Array<{ id: string; name: string; quantity: number; unit: string }>;
  attachments: Array<{ id: string; originalName: string; url: string; mimeType: string }>;
  activity: Array<{ id: string; type: string; at: string; title: string; body?: string; actor?: { name: string } | null }>;
  permissions: { canCommentInternal: boolean; canSeeInternal: boolean; canSeeMaterials: boolean };
};

type Me = { role: Role; id: string };
type Lookups = { technicians: Array<{ id: string; name: string }> };

export function TicketPage({ id }: { id: string }) {
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/tickets/${id}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Не удалось открыть заявку");
    setTicket(data);
  }, [id]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => setMe(data.user));
    fetch("/api/lookups")
      .then((res) => res.json())
      .then(setLookups);
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function post(path: string, body?: unknown, extra?: RequestInit) {
    setMessage(null);
    const res = await fetch(path, {
      method: "POST",
      headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" },
      body: body instanceof FormData ? body : JSON.stringify(body ?? {}),
      ...extra,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Операция не выполнена");
      return;
    }
    setError(null);
    setTicket(data);
    setMessage("Изменения сохранены");
  }

  if (error && !ticket) return <EmptyState title="Заявка недоступна" description={error} />;
  if (!ticket || !me) return <Skeleton className="h-96" />;

  const transitions = allowedTransitionsForRole(me.role, ticket.status);
  const canManage = me.role === "DISPATCHER" || me.role === "ADMIN";
  const canWork = me.role === "TECHNICIAN" || canManage;
  const canDecide =
    (me.role === "CLIENT" || canManage) &&
    (ticket.status === "WAITING_CLIENT" || ticket.status === "QUALITY_CHECK" || ticket.status === "COMPLETED");

  return (
    <article>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm text-muted">{ticket.number}</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">{ticket.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <PriorityBadge priority={ticket.priority} label={ticket.priorityLabel} />
            <StatusBadge status={ticket.status} label={ticket.statusLabel} />
            <SlaBadge state={ticket.sla.state} text={ticket.sla.badge} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canDecide && ticket.status !== "COMPLETED" ? (
            <Button onClick={() => post(`/api/tickets/${ticket.id}/decision`, { action: "confirm" })}>
              Подтвердить выполнение
            </Button>
          ) : null}
          {canDecide ? (
            <Button
              variant="secondary"
              onClick={() => post(`/api/tickets/${ticket.id}/decision`, { action: "reopen" })}
            >
              Вернуть на доработку
            </Button>
          ) : null}
        </div>
      </header>
      {error ? (
        <p className="mb-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="mb-3 text-sm text-ok">{message}</p> : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <div className="grid gap-4">
          <Card>
            <h2 className="text-sm font-semibold">Основная информация</h2>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted">Организация</dt>
                <dd>{ticket.organization.name}</dd>
              </div>
              <div>
                <dt className="text-muted">Объект</dt>
                <dd>
                  {ticket.site.name}
                  <span className="block text-muted">{ticket.site.address}</span>
                </dd>
              </div>
              <div>
                <dt className="text-muted">Категория</dt>
                <dd>{ticket.category.name}</dd>
              </div>
              <div>
                <dt className="text-muted">Автор</dt>
                <dd>{ticket.createdBy?.name}</dd>
              </div>
              <div>
                <dt className="text-muted">Создана</dt>
                <dd>{new Date(ticket.createdAt).toLocaleString("ru-RU")}</dd>
              </div>
              <div>
                <dt className="text-muted">Исполнитель</dt>
                <dd>{ticket.assignedTo?.name ?? "Не назначен"}</dd>
              </div>
            </dl>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">Описание</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{ticket.description}</p>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">Лента событий</h2>
            <ol className="mt-3 space-y-3">
              {ticket.activity.map((item) => (
                <li key={item.id} className="border-l-2 border-accent/40 pl-3">
                  <p className="text-sm font-medium">{item.title}</p>
                  {item.body ? <p className="text-sm text-muted">{item.body}</p> : null}
                  <p className="text-xs text-muted">
                    {item.actor?.name ?? "Система"} · {new Date(item.at).toLocaleString("ru-RU")}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold">Комментарии</h2>
            <ul className="mt-3 space-y-3">
              {ticket.comments.map((item) => (
                <li key={item.id} className="rounded-md border border-line p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted">
                    {item.visibility === "INTERNAL" ? "Внутренняя заметка" : "Публичный комментарий"}
                  </p>
                  <p className="mt-1 text-sm">{item.body}</p>
                  <p className="mt-1 text-xs text-muted">
                    {item.author?.name} · {new Date(item.createdAt).toLocaleString("ru-RU")}
                  </p>
                </li>
              ))}
            </ul>
            <CommentBox
              canInternal={ticket.permissions.canCommentInternal}
              onSubmit={(visibility, body) =>
                post(`/api/tickets/${ticket.id}/comments`, { visibility, body })
              }
            />
          </Card>
        </div>
        <div className="grid gap-4">
          {canManage ? (
            <Card>
              <h2 className="text-sm font-semibold">Действия диспетчера</h2>
              <form
                className="mt-3 grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  post(`/api/tickets/${ticket.id}/assign`, { userId: form.get("userId") });
                }}
              >
                <Field label="Назначить исполнителя" htmlFor="userId">
                  <select id="userId" name="userId" className={inputClass()} required>
                    <option value="">Выберите</option>
                    {lookups?.technicians.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Button type="submit">Назначить</Button>
              </form>
              <form
                className="mt-4 grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  post(`/api/tickets/${ticket.id}/priority`, { priority: form.get("priority") });
                }}
              >
                <Field label="Приоритет" htmlFor="priority">
                  <select id="priority" name="priority" className={inputClass()} defaultValue={ticket.priority}>
                    {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Button type="submit" variant="secondary">
                  Изменить приоритет
                </Button>
              </form>
            </Card>
          ) : null}
          {transitions.length > 0 ? (
            <Card>
              <h2 className="text-sm font-semibold">Изменить статус</h2>
              <form
                className="mt-3 grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  post(`/api/tickets/${ticket.id}/status`, {
                    status: form.get("status"),
                    note: form.get("note"),
                  });
                }}
              >
                <Field label="Новый статус" htmlFor="status">
                  <select id="status" name="status" className={inputClass()} required>
                    {transitions.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Комментарий к переходу" htmlFor="note">
                  <input id="note" name="note" className={inputClass()} />
                </Field>
                <Button type="submit">Обновить статус</Button>
              </form>
            </Card>
          ) : null}
          <Card>
            <h2 className="text-sm font-semibold">Журнал работ</h2>
            <p className="mt-1 text-sm text-muted">Суммарно {ticket.totalHours.toFixed(2)} ч</p>
            <ul className="mt-3 space-y-2 text-sm">
              {ticket.workEntries.map((item) => (
                <li key={item.id}>
                  <span className="font-medium">{item.description}</span>
                  <span className="block text-muted">
                    {item.durationHours} ч · {item.performedBy?.name}
                  </span>
                </li>
              ))}
            </ul>
            {canWork ? (
              <form
                className="mt-3 grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  post(`/api/tickets/${ticket.id}/work`, {
                    description: form.get("description"),
                    durationHours: Number(form.get("durationHours")),
                  });
                  event.currentTarget.reset();
                }}
              >
                <Field label="Описание работы" htmlFor="work-description">
                  <input id="work-description" name="description" required className={inputClass()} />
                </Field>
                <Field label="Часы" htmlFor="durationHours">
                  <input
                    id="durationHours"
                    name="durationHours"
                    type="number"
                    step="0.25"
                    min="0.25"
                    required
                    className={inputClass()}
                  />
                </Field>
                <Button type="submit" variant="secondary">
                  Добавить работу
                </Button>
              </form>
            ) : null}
          </Card>
          {ticket.permissions.canSeeMaterials ? (
            <Card>
              <h2 className="text-sm font-semibold">Материалы</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {ticket.materials.map((item) => (
                  <li key={item.id}>
                    {item.name} — {item.quantity} {item.unit}
                  </li>
                ))}
              </ul>
              {canWork ? (
                <form
                  className="mt-3 grid gap-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    post(`/api/tickets/${ticket.id}/materials`, {
                      name: form.get("name"),
                      quantity: Number(form.get("quantity")),
                      unit: form.get("unit"),
                    });
                    event.currentTarget.reset();
                  }}
                >
                  <Field label="Материал" htmlFor="material-name">
                    <input id="material-name" name="name" required className={inputClass()} />
                  </Field>
                  <Field label="Количество" htmlFor="quantity">
                    <input id="quantity" name="quantity" type="number" step="0.1" required className={inputClass()} />
                  </Field>
                  <Field label="Ед." htmlFor="unit">
                    <input id="unit" name="unit" defaultValue="шт." className={inputClass()} />
                  </Field>
                  <Button type="submit" variant="secondary">
                    Добавить материал
                  </Button>
                </form>
              ) : null}
            </Card>
          ) : null}
          <Card>
            <h2 className="text-sm font-semibold">Вложения</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {ticket.attachments.map((item) => (
                <li key={item.id}>
                  <a className="text-accent-strong underline" href={item.url}>
                    {item.originalName}
                  </a>
                </li>
              ))}
            </ul>
            <form
              className="mt-3 grid gap-3"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = new FormData(form);
                await post(`/api/tickets/${ticket.id}/attachments`, data);
                form.reset();
              }}
            >
              <Field label="Файл" htmlFor="file">
                <input id="file" name="file" type="file" required className="text-sm" />
              </Field>
              <Button type="submit" variant="secondary">
                Загрузить
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </article>
  );
}

function CommentBox({
  canInternal,
  onSubmit,
}: {
  canInternal: boolean;
  onSubmit: (visibility: "PUBLIC" | "INTERNAL", body: string) => void;
}) {
  return (
    <form
      className="mt-4 grid gap-3 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        onSubmit((form.get("visibility") as "PUBLIC" | "INTERNAL") ?? "PUBLIC", String(form.get("body")));
        event.currentTarget.reset();
      }}
    >
      <Field label="Текст комментария" htmlFor="comment-body">
        <textarea id="comment-body" name="body" required rows={3} className={inputClass()} />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Тип комментария</legend>
        <label className="mr-4 text-sm">
          <input type="radio" name="visibility" value="PUBLIC" defaultChecked className="mr-1" />
          Публичный — виден клиенту
        </label>
        {canInternal ? (
          <label className="text-sm">
            <input type="radio" name="visibility" value="INTERNAL" className="mr-1" />
            Внутренняя заметка — только сотрудники
          </label>
        ) : null}
      </fieldset>
      <Button type="submit" variant="secondary">
        Добавить комментарий
      </Button>
    </form>
  );
}
