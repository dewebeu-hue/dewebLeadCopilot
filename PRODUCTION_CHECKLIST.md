# Production Checklist

Use this before sharing or deploying `deweb Lead Copilot`.

## Access

- [ ] `APP_PASSWORD` is set and has at least 8 characters.
- [ ] `APP_AUTH_SECRET` is set with at least 32 random characters.
- [ ] The deployed app redirects unauthenticated users to `/login`.
- [ ] The deployment URL is not advertised as a public signup/SaaS app.

## Environment

- [ ] `NEXT_PUBLIC_CONVEX_URL` points to the intended Convex deployment.
- [ ] `CONVEX_DEPLOYMENT` matches the intended Convex deployment.
- [ ] `OPENAI_API_KEY` is set only in Convex environment variables.
- [ ] `OPENAI_MODEL` is set intentionally or left to the default `gpt-4.1-mini`.
- [ ] `.env.local` and real secrets are not committed.

## Data And Outreach

- [ ] Leads come from manual entry, user-supplied CSV, or other lawful internal sources.
- [ ] Source URLs are kept where available.
- [ ] Do-not-contact requests are moved to `do_not_contact`.
- [ ] Every generated message is reviewed before manual sending.
- [ ] No scraping, automated email sending, LinkedIn automation, payments, subscriptions, or multi-user SaaS behavior has been added.

## Verification

- [ ] `npm test` passes.
- [ ] `npm run typecheck` passes.
- [ ] `npm run lint` passes.
- [ ] `npm run build` passes.
- [ ] `npm run convex:typecheck` passes with the configured Convex deployment.
- [ ] Manual QA covers login, add lead, analyze/generate fallback, copy/mark sent, follow-up complete/reschedule/cancel, import preview, export CSV, settings save/reset, and logout.
