"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, inputClass } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password"),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setPending(false);
    if (!res.ok) {
      setError(data.error ?? "Не удалось войти");
      return;
    }
    router.replace("/dashboard");
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <h1 className="text-2xl font-semibold text-ink">Вход</h1>
      <p className="mt-2 text-sm text-muted">
        Производственная аутентификация по email и паролю. Для live demo используйте{" "}
        <a className="text-accent-strong underline" href="/demo">
          /demo
        </a>
        .
      </p>
      <form className="mt-6 grid gap-4" onSubmit={onSubmit}>
        <Field label="Email" htmlFor="email">
          <input id="email" name="email" type="email" required className={inputClass()} autoComplete="username" />
        </Field>
        <Field label="Пароль" htmlFor="password">
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            className={inputClass()}
            autoComplete="current-password"
          />
        </Field>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? "Проверка…" : "Войти"}
        </Button>
      </form>
    </main>
  );
}
