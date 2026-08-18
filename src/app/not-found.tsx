import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-ink">Страница не найдена</h1>
      <p className="mt-2 text-muted">Проверьте адрес или вернитесь к списку заявок.</p>
      <Link className="mt-6 text-accent-strong underline" href="/tickets">
        К заявкам
      </Link>
    </main>
  );
}
