"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui";

type Me = {
  id: string;
  name: string;
  role: "CLIENT" | "DISPATCHER" | "TECHNICIAN" | "ADMIN";
  roleLabel: string;
  unread: number;
};

const NAV = [
  { href: "/dashboard", label: "Дашборд", roles: ["CLIENT", "DISPATCHER", "TECHNICIAN", "ADMIN"] },
  { href: "/tickets", label: "Заявки", roles: ["CLIENT", "DISPATCHER", "TECHNICIAN", "ADMIN"] },
  { href: "/tickets/new", label: "Новая заявка", roles: ["CLIENT", "DISPATCHER", "ADMIN"] },
  { href: "/notifications", label: "Уведомления", roles: ["CLIENT", "DISPATCHER", "TECHNICIAN", "ADMIN"] },
  { href: "/admin/organizations", label: "Организации", roles: ["ADMIN"] },
  { href: "/admin/users", label: "Пользователи", roles: ["ADMIN"] },
  { href: "/admin/sites", label: "Объекты", roles: ["ADMIN"] },
  { href: "/admin/categories", label: "Категории", roles: ["ADMIN"] },
  { href: "/admin/sla", label: "SLA", roles: ["ADMIN"] },
  { href: "/admin/audit", label: "Журнал аудита", roles: ["ADMIN"] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me")
      .then(async (res) => {
        const data = await res.json();
        if (!data.user) {
          router.replace("/demo");
          return;
        }
        if (!cancelled) setMe(data.user);
      })
      .catch(() => {
        if (!cancelled) setError("Не удалось проверить сессию");
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/demo");
  }

  const links = NAV.filter((item) => (me ? item.roles.includes(me.role) : false));

  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[240px_1fr]">
      <div
        className={cn(
          "fixed inset-0 z-40 bg-ink/40 lg:hidden",
          open ? "block" : "hidden",
        )}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-sidebar text-white lg:static lg:w-auto",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          "transition-transform",
        )}
        aria-label="Основная навигация"
      >
        <div className="border-b border-white/10 px-5 py-5">
          <p className="font-mono text-xs tracking-[0.2em] text-sidebar-muted uppercase">
            ServiceFlow
          </p>
          <p className="mt-1 text-sm text-sidebar-muted">Управление заявками</p>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {links.map((item) => {
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href) && item.href !== "/tickets/new");
            const isExactTickets = item.href === "/tickets" && pathname.startsWith("/tickets/new");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "mb-1 block rounded-md px-3 py-2 text-sm",
                  active && !isExactTickets
                    ? "bg-white/10 text-white"
                    : "text-sidebar-muted hover:bg-sidebar-hover hover:text-white",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        {me ? (
          <div className="border-t border-white/10 px-5 py-4">
            <p className="text-sm font-medium">{me.name}</p>
            <p className="text-xs text-sidebar-muted">{me.roleLabel}</p>
            <Button variant="ghost" className="mt-3 px-0 text-sidebar-muted" onClick={logout}>
              Выйти
            </Button>
          </div>
        ) : null}
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-card px-4 py-3">
          <button
            type="button"
            className="rounded-md border border-line px-3 py-1.5 text-sm lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((value) => !value)}
          >
            Меню
          </button>
          <p className="hidden text-sm text-muted lg:block">
            Рабочий контур сервисной компании · синтетические данные
          </p>
          <Link href="/notifications" className="text-sm text-accent-strong">
            Уведомления{me && me.unread > 0 ? ` (${me.unread})` : ""}
          </Link>
        </header>
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">
          {error ? <p className="text-danger">{error}</p> : null}
          {me ? children : <p className="text-sm text-muted">Загрузка рабочей области…</p>}
        </main>
      </div>
    </div>
  );
}
