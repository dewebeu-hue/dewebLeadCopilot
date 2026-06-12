"use client";

import * as React from "react";
import { RotateCcw, Save, ShieldCheck } from "lucide-react";
import { useLeadData } from "@/components/lead-data-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Panel, PanelHeader } from "@/components/ui/panel";
import type { ICPSettings } from "@/lib/types";

const envRows = [
  { key: "CONVEX_DEPLOYMENT", purpose: "Convex deployment identifier for backend development" },
  { key: "NEXT_PUBLIC_CONVEX_URL", purpose: "Client URL used when wiring live Convex data" },
  { key: "OPENAI_API_KEY", purpose: "Server-side key used only by Convex AI actions" },
  { key: "OPENAI_MODEL", purpose: "Optional model override for Convex AI actions" },
  { key: "APP_PASSWORD", purpose: "Internal app password, minimum 8 characters" },
  { key: "APP_AUTH_SECRET", purpose: "Signing secret for the private session cookie, minimum 32 characters" }
];

function linesToArray(value: string): string[] {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function arrayToLines(value: string[]): string {
  return value.join("\n");
}

export default function SettingsPage() {
  const { settings, updateSettings, resetSettings, pendingAction } = useLeadData();
  const [draft, setDraft] = React.useState(settings);

  React.useEffect(() => {
    const id = window.setTimeout(() => setDraft(settings), 0);
    return () => window.clearTimeout(id);
  }, [settings]);

  function update<K extends keyof ICPSettings>(key: K, value: ICPSettings[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    await updateSettings(draft);
  }

  async function reset() {
    await resetSettings();
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">Settings</h1>
          <p className="mt-1 text-sm text-muted">ICP and AI behavior defaults for deweb outreach.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={pendingAction === "settings"} onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
          <Button disabled={pendingAction === "settings"} onClick={save}>
            <Save className="h-4 w-4" />
            {pendingAction === "settings" ? "Saving..." : "Save settings"}
          </Button>
        </div>
      </div>

      <Panel>
        <PanelHeader title="ICP profile" subtitle="Used by scoring, analysis prompts, and fallback message templates" />
        <div className="grid gap-4 p-4 lg:grid-cols-2">
          <Field label="Founder name">
            <Input value={draft.founderName} onChange={(event) => update("founderName", event.target.value)} />
          </Field>
          <Field label="Company name">
            <Input value={draft.companyName} onChange={(event) => update("companyName", event.target.value)} />
          </Field>
          <div className="lg:col-span-2">
            <Field label="Company description">
              <Textarea
                value={draft.companyDescription}
                onChange={(event) => update("companyDescription", event.target.value)}
              />
            </Field>
          </div>
          <Field label="Default tone">
            <Input value={draft.defaultTone} onChange={(event) => update("defaultTone", event.target.value)} />
          </Field>
          <Field label="Default language">
            <Select
              value={draft.defaultLanguage}
              onChange={(event) => update("defaultLanguage", event.target.value as ICPSettings["defaultLanguage"])}
            >
              <option value="hr">Croatian</option>
              <option value="en">English</option>
            </Select>
          </Field>
          <Field label="Min deal value">
            <Input
              type="number"
              value={draft.minEstimatedDealValue}
              onChange={(event) => update("minEstimatedDealValue", Number(event.target.value))}
            />
          </Field>
          <Field label="Max deal value">
            <Input
              type="number"
              value={draft.maxEstimatedDealValue}
              onChange={(event) => update("maxEstimatedDealValue", Number(event.target.value))}
            />
          </Field>
          <label className="flex items-center gap-3 rounded-md border border-line bg-white px-3 py-2 text-sm">
            <input
              type="checkbox"
              checked={draft.includeOptOutLine}
              onChange={(event) => update("includeOptOutLine", event.target.checked)}
            />
            Include polite opt-out line
          </label>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Targeting" subtitle="One item per line" />
          <div className="grid gap-4 p-4">
            <Field label="Target industries">
              <Textarea
                value={arrayToLines(draft.targetIndustries)}
                onChange={(event) => update("targetIndustries", linesToArray(event.target.value))}
              />
            </Field>
            <Field label="Target cities">
              <Textarea
                value={arrayToLines(draft.targetCities)}
                onChange={(event) => update("targetCities", linesToArray(event.target.value))}
              />
            </Field>
            <Field label="Blocked industries">
              <Textarea
                value={arrayToLines(draft.blockedIndustries)}
                onChange={(event) => update("blockedIndustries", linesToArray(event.target.value))}
              />
            </Field>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Offers" subtitle="Used by AI and fallback message templates" />
          <div className="p-4">
            <Field label="Preferred offers">
              <Textarea
                className="min-h-80"
                value={arrayToLines(draft.preferredOffers)}
                onChange={(event) => update("preferredOffers", linesToArray(event.target.value))}
              />
            </Field>
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHeader title="Environment" subtitle="Runtime values for Convex and OpenAI" />
        <div className="divide-y divide-line">
          {envRows.map((row) => (
            <div key={row.key} className="grid gap-2 px-4 py-4 md:grid-cols-[260px_1fr]">
              <code className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-ink">{row.key}</code>
              <p className="text-sm text-muted">{row.purpose}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Safety and compliance" subtitle="V1 intentionally keeps outreach manual" />
        <div className="grid gap-3 p-4 text-sm leading-6 text-muted">
          <div className="flex gap-3 rounded-md border border-line bg-white p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <p>No automated email sending is implemented. Message drafts are copied and sent manually.</p>
          </div>
          <div className="flex gap-3 rounded-md border border-line bg-white p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <p>No scraping is implemented. Leads are entered manually or imported from user-supplied CSV data.</p>
          </div>
          <div className="flex gap-3 rounded-md border border-line bg-white p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <p>Every message is a draft. Dinko must review it before sending.</p>
          </div>
          <div className="flex gap-3 rounded-md border border-line bg-white p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <p>Use only public business contact details, keep source URLs, and respect opt-out or do-not-contact requests.</p>
          </div>
          <div className="flex gap-3 rounded-md border border-line bg-white p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <p>Deploy behind the password gate only. This workspace contains private lead notes, contacts, and AI drafts.</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
