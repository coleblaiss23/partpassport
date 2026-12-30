export default function Loading() {
 return (
 <main className="mx-auto max-w-3xl px-4 py-16" aria-busy="true">
 <div className="h-6 w-48 bg-pp-surface-2" />
 <div className="mt-4 h-24 border border-pp-border bg-pp-surface" />
 <div className="mt-4 h-40 border border-pp-border bg-pp-surface" />
 <p className="pp-track mt-4 text-xs text-pp-muted">Loading compliance workspace…</p>
 </main>
 );
}
