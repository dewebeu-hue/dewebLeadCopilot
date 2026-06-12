import { isAuthConfigured } from "@/lib/auth";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; next?: string; setup?: string }>;
}) {
  const params = await searchParams;
  const configured = isAuthConfigured(process.env);
  const next = params.next ?? "/";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <section className="w-full max-w-sm rounded-lg border border-line bg-white p-6 shadow-panel">
        <div className="mb-6">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-accent text-sm font-bold text-white">
            d
          </div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">deweb Lead Copilot</h1>
          <p className="mt-1 text-sm text-muted">Internal sales cockpit</p>
        </div>

        {!configured ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-danger">
            Auth is not configured. Set APP_PASSWORD with at least 8 characters and APP_AUTH_SECRET with at least 32 characters.
          </div>
        ) : (
          <form action="/api/auth/login" method="post" className="grid gap-4">
            <input type="hidden" name="next" value={next} />
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium text-ink">Password</span>
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="h-10 rounded-md border border-line bg-white px-3 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 focus:border-accent"
              />
            </label>
            {params.error ? <p className="text-sm text-danger">Pogresna lozinka.</p> : null}
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center rounded-md bg-accent px-4 text-sm font-medium text-white shadow-sm transition hover:bg-accent-ink"
            >
              Login
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
