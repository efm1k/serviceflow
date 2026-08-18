import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <p className="font-mono text-sm text-muted">403</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">Недостаточно прав</h1>
      <p className="mt-2 text-muted">Этот раздел недоступен для текущей роли.</p>
      <Link className="mt-6 text-accent-strong underline" href="/dashboard">
        На дашборд
      </Link>
    </main>
  );
}
