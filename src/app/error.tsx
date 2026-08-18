"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <h1 className="text-2xl font-semibold text-ink">Не удалось загрузить экран</h1>
      <p className="mt-2 text-muted">Попробуйте ещё раз. Технические детали скрыты.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 self-start rounded-md bg-accent px-4 py-2 text-white"
      >
        Повторить
      </button>
    </main>
  );
}
