# deweb Lead Copilot

Internal MVP for a solo founder managing B2B sales leads. It supports lead CRUD, dashboard metrics, funnel movement, follow-up queues, CSV import/export, local AI-style analysis/draft generation for instant use, and Convex/OpenAI backend functions for production wiring.

This is a private workspace. It contains lead/contact details, notes, follow-ups, and AI-generated outreach drafts, so it must be deployed behind the built-in password gate or another private access layer.

## Stack

- Next.js App Router, React, TypeScript
- Tailwind CSS with local shadcn-style UI primitives
- Convex schema, queries, mutations, and actions
- OpenAI Chat Completions Structured Outputs for backend AI actions

## Install and run Next.js

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

On Windows, if PowerShell blocks `npm.ps1`, run the same scripts with `npm.cmd`, for example `npm.cmd run dev`.

Set these private app variables in `.env.local` before using the app:

```bash
APP_PASSWORD=choose-a-private-password
APP_AUTH_SECRET=use-at-least-32-random-characters
```

The UI stores the MVP workspace in browser localStorage when `NEXT_PUBLIC_CONVEX_URL` is not set, so it works immediately without sending email, scraping sites, or needing live backend setup.

## Convex setup

```bash
npx convex dev
```

Add the generated values to `.env.local`:

```bash
CONVEX_DEPLOYMENT=your-deployment
NEXT_PUBLIC_CONVEX_URL=https://your-deployment.convex.cloud
```

Set the server-side OpenAI key in Convex:

```bash
npx convex env set OPENAI_API_KEY your_key
npx convex env set OPENAI_MODEL gpt-4.1-mini
```

Required environment variables:

- `CONVEX_DEPLOYMENT`: created by `npx convex dev`
- `NEXT_PUBLIC_CONVEX_URL`: public Convex URL used by the app
- `OPENAI_API_KEY`: stored in Convex env for AI actions
- `OPENAI_MODEL`: optional model override, defaults to `gpt-4.1-mini`
- `APP_PASSWORD`: internal app password, at least 8 characters
- `APP_AUTH_SECRET`: private HMAC signing secret, at least 32 characters

## Included backend

- `convex/schema.ts`: tables for leads, analyses, messages, activities, followUps, importBatches, settings
- `convex/leads.ts`: `createLead`, `updateLead`, `getLead`, `listLeads`, `deleteLead`, `updateLeadStatus`, `markLeadContacted`
- `convex/analyses.ts`: `getLatestAnalysisForLead`, `listAnalysesForLead`, `saveAnalysisForLead`
- `convex/messages.ts`: `listMessagesForLead`, `saveGeneratedMessages`, `markMessageCopied`, `markMessageSentManually`
- `convex/followUps.ts`: overdue/today/upcoming/due queues, `listFollowUpsForLead`, `createFollowUp`, `rescheduleFollowUp`, `cancelFollowUp`, `completeFollowUp`
- `convex/imports.ts`: `importLeadsFromRows`, `listImportBatches`
- `convex/activities.ts`: `listActivitiesForLead`, `createActivity`
- `convex/ai.ts`: OpenAI structured JSON actions for `analyzeLead` and `generateMessages`

If `OPENAI_API_KEY` is missing, AI actions return a clear UI-safe error and do not save partial data.

## Daily workflow

1. Import leads from `/imports` or add one manually with the Add lead button. CSV import supports upload, paste, header aliases, comma/semicolon files, preview, validation, and duplicate detection.
2. Start each day on `/today`: complete overdue/today follow-ups, contact ready leads, and handle untouched message drafts.
3. Open a lead detail page, run analysis, review the score/problem/offer, generate Croatian outreach drafts, and copy or mark a draft as sent manually.
4. Marking a lead contacted schedules the first follow-up for 3 days later. Marking proposal sent schedules a proposal follow-up for 3 days later.
5. Work `/followups` for the full queue. Complete, reschedule, cancel, and filter follow-ups. Completing the first follow-up schedules a second 7 days later; completing the second schedules a no-response review 7 days later.
6. Move leads through `/funnel` or lead detail. Won, lost, and do-not-contact outcomes cancel open follow-ups automatically.

## Using the app every day

1. Open `/today`.
2. Finish overdue follow-ups first.
3. Complete follow-ups due today.
4. Copy/send prepared messages manually outside the app.
5. Use "Copy + mark sent" so the message is marked sent, the lead is marked contacted when appropriate, and the first follow-up is scheduled.
6. Work high-score ready leads.
7. Research leads with missing contact info.
8. Move replied leads to proposal, follow-up, won, or lost quickly.
9. Import new leads only after the daily action queue is handled.
10. Export filtered leads from `/leads` when a manual backup or handoff is needed.

Today priority logic:

- overdue follow-up
- due today follow-up
- proposal follow-up
- replied lead needing a next step
- high-score ready-to-contact lead
- generated message not sent
- new high-score lead not contacted
- lead needing research

Best message logic:

- first contact prefers `soft_intro`
- high-score leads can use `direct_offer`
- Facebook/phone analysis preferences use matching message types
- contacted leads prefer `follow_up`
- otherwise the newest available draft is shown

Stale lead logic:

- new leads older than 14 days
- ready-to-contact leads not contacted after 7 days
- contacted leads with no reply after 7 days
- proposal-sent leads without recent proposal follow-up activity after 7 days

The app never sends outreach automatically, never scrapes websites, and never performs LinkedIn automation. Copying and sending remain manual founder actions.

## AI behavior

Lead scoring follows a 100-point rubric: business fit, visible need, reachability, deal potential, and timing. The score controls priority: 80-100 high, 50-79 medium, below 50 low.

ICP settings on `/settings` control target industries, blocked industries, preferred deweb offers, default tone, Croatian/English preference, price range, opt-out line, founder name, and company description. The AI actions load these settings before analyzing leads or generating messages.

Generated outreach messages are Croatian by default and must stay short, specific, non-spammy, and based only on provided lead data. V1 does not send messages automatically; every draft must be reviewed, copied, and sent manually by the user.

If `OPENAI_API_KEY` is missing, message generation can still create clearly labeled fallback/template drafts from lead data and ICP settings. AI must not invent facts, fake familiarity, recommendations, prior conversations, or performance claims.

Message quality checks reject obvious hype or pressure language such as `revolucionar`, `garantiramo`, `300%`, `hitno`, `morate`, and likely fake claims such as `razgovarali smo`.

## Safety

- No automated email sending in V1
- No scraping in V1
- No LinkedIn automation in V1
- Manual copy/send workflow only
- Leads support `do_not_contact` status and source URLs
- Generated drafts include polite opt-out wording
- Password gate is required for app access
- Do not deploy this app as a public anonymous URL

## Deployment

For a Vercel-style deployment:

1. Create or connect a Convex deployment and set `NEXT_PUBLIC_CONVEX_URL` plus `CONVEX_DEPLOYMENT`.
2. Set `OPENAI_API_KEY` and optional `OPENAI_MODEL` in Convex environment variables, not in client-side code.
3. Set `APP_PASSWORD` and `APP_AUTH_SECRET` in the hosting provider environment variables.
4. Run the checks below locally before promoting the deployment.
5. Open the deployed URL in a private window and confirm unauthenticated access redirects to `/login`.

Use a long random value for `APP_AUTH_SECRET`; changing it logs everyone out.

## Checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run convex:typecheck
```

`npm run convex:typecheck` needs a configured Convex project/deployment.
