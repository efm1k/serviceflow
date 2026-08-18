"use client";

import { useEffect, useState } from "react";
import { Button, Field, PageHeader, inputClass } from "@/components/ui";

export default function SitesPage() {
  const [items, setItems] = useState<Array<{ id: string; name: string; address: string; organization: { name: string } }>>([]);
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string }>>([]);

  async function load() {
    const [sites, organizations] = await Promise.all([
      fetch("/api/admin/sites").then((res) => res.json()),
      fetch("/api/admin/organizations").then((res) => res.json()),
    ]);
    setItems(sites.items ?? []);
    setOrgs(organizations.items ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <PageHeader title="Объекты" />
      <div className="table-wrap rounded-lg border border-line bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line bg-canvas text-muted">
            <tr>
              <th className="px-3 py-2">Объект</th>
              <th className="px-3 py-2">Адрес</th>
              <th className="px-3 py-2">Организация</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-line last:border-0">
                <td className="px-3 py-2">{item.name}</td>
                <td className="px-3 py-2">{item.address}</td>
                <td className="px-3 py-2">{item.organization.name}</td>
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
          await fetch("/api/admin/sites", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              organizationId: form.get("organizationId"),
              name: form.get("name"),
              address: form.get("address"),
            }),
          });
          event.currentTarget.reset();
          await load();
        }}
      >
        <h2 className="font-medium">Новый объект</h2>
        <Field label="Организация" htmlFor="organizationId">
          <select id="organizationId" name="organizationId" required className={inputClass()}>
            {orgs.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Название" htmlFor="name">
          <input id="name" name="name" required className={inputClass()} />
        </Field>
        <Field label="Адрес" htmlFor="address">
          <input id="address" name="address" required className={inputClass()} />
        </Field>
        <Button type="submit">Создать</Button>
      </form>
    </div>
  );
}
