"use client";
import { btnPrimary, btnSecondary } from "@/components/ui";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const detail =
    process.env.NODE_ENV === "development"
      ? error.message || error.digest
      : error.digest
        ? `Reference: ${error.digest}`
        : null;

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-semibold text-pp-text">Something went wrong</h1>
      <p className="text-pp-secondary">
        The request didn&apos;t complete. If this is a new dashboard page (Custody, Compliance, or
        Audit share), confirm database migrations are applied and restart the dev server so Prisma
        picks up the latest client.
      </p>
      {detail && (
        <p className="break-all border border-pp-border bg-pp-surface px-3 py-2 text-left text-xs text-pp-muted">
          {detail}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={reset} className={btnPrimary}>
          Try again
        </button>
        <a href="/dashboard" className={btnSecondary}>
          Back to dashboard
        </a>
      </div>
    </main>
  );
}
