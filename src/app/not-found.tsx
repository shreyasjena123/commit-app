export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-5 py-8 text-center">
      <div className="text-xs uppercase tracking-widest text-muted">Commit</div>
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <a href="/dashboard" className="text-accent text-sm hover:underline">
        Back to dashboard
      </a>
    </main>
  );
}
