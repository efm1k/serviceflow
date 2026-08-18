"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DEMO_PERSONAS } from "@/lib/auth/demo";
import { Button, Card } from "@/components/ui";

export function DemoLogin() {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function enter(key: string) {
    setPending(key);
    setError(null);
    const res = await fetch("/api/auth/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Вход недоступен");
      setPending(null);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl content-center px-4 py-10">
      <p className="font-mono text-xs tracking-[0.25em] text-accent-strong uppercase">
        ServiceFlow Demo
      </p>
      <h1 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Управление заявками сервисной компании
      </h1>
      <p className="mt-3 max-w-2xl text-muted">
        B2B web-приложение: роли, multi-tenant изоляция, SLA, внутренние заметки и журнал
        изменений. Данные синтетические.
      </p>
      {error ? (
        <p className="mt-4 rounded-md border border-danger/30 bg-rose-50 px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {DEMO_PERSONAS.map((persona) => (
          <Card key={persona.key}>
            <p className="text-xs font-medium tracking-wide text-muted uppercase">
              {persona.subtitle}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-ink">{persona.displayName}</h2>
            <p className="mt-2 text-sm text-muted">{persona.description}</p>
            <Button
              className="mt-4"
              disabled={pending !== null}
              onClick={() => enter(persona.key)}
            >
              {pending === persona.key ? "Вход…" : "Войти"}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
