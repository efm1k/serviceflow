"use client";

import { useEffect, useState } from "react";
import { Button, Field, PageHeader, inputClass } from "@/components/ui";
import { ROLE_LABELS } from "@/domain/labels";

type UserRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: keyof typeof ROLE_LABELS;
  isActive: boolean;
  memberships: Array<{ organization: { name: string } }>;
};

export default function UsersPage() {
  const [items, setItems] = useState<UserRow[]>([]);
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [users, organizations] = await Promise.all([
      fetch("/api/admin/users").then((res) => res.json()),
      fetch("/api/admin/organizations").then((res) => res.json()),
    ]);
    if (users.error) setError(users.error);
    else setItems(users.items);
    setOrgs(organizations.items ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <PageHeader title="Пользователи" description="Роли назначаются на сервере, не в интерфейсе клиента" />
      {error ? <p className="text-danger">{error}</p> : null}
      <div className="table-wrap rounded-lg border border-line bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line bg-canvas text-muted">
            <tr>
              <th className="px-3 py-2">Имя</th>
              <th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">Роль</th>
              <th className="px-3 py-2">Организация</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-line last:border-0">
                <td className="px-3 py-2">
                  {item.firstName} {item.lastName}
                </td>
                <td className="px-3 py-2">{item.email}</td>
                <td className="px-3 py-2">{ROLE_LABELS[item.role]}</td>
                <td className="px-3 py-2">
                  {item.memberships.map((m) => m.organization.name).join(", ") || "—"}
                </td>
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
          await fetch("/api/admin/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              firstName: form.get("firstName"),
              lastName: form.get("lastName"),
              email: form.get("email"),
              username: form.get("username"),
              role: form.get("role"),
              organizationId: form.get("organizationId") || undefined,
            }),
          });
          event.currentTarget.reset();
          await load();
        }}
      >
        <h2 className="font-medium">Новый пользователь</h2>
        <Field label="Имя" htmlFor="firstName">
          <input id="firstName" name="firstName" required className={inputClass()} />
        </Field>
        <Field label="Фамилия" htmlFor="lastName">
          <input id="lastName" name="lastName" required className={inputClass()} />
        </Field>
        <Field label="Email" htmlFor="email">
          <input id="email" name="email" type="email" required className={inputClass()} />
        </Field>
        <Field label="Логин" htmlFor="username">
          <input id="username" name="username" required className={inputClass()} />
        </Field>
        <Field label="Роль" htmlFor="role">
          <select id="role" name="role" className={inputClass()}>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Организация (для клиента)" htmlFor="organizationId">
          <select id="organizationId" name="organizationId" className={inputClass()}>
            <option value="">Нет</option>
            {orgs.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        </Field>
        <Button type="submit">Создать</Button>
      </form>
    </div>
  );
}
