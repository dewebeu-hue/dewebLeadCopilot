"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { useLeadData } from "@/components/lead-data-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Panel, PanelHeader } from "@/components/ui/panel";

export default function NewLeadPage() {
  const router = useRouter();
  const { addLead } = useLeadData();
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    companyName: "",
    industry: "",
    city: "",
    website: "",
    facebookUrl: "",
    instagramUrl: "",
    linkedinUrl: "",
    publicEmail: "",
    publicPhone: "",
    source: "Manual",
    sourceUrl: "",
    notes: ""
  });

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.companyName.trim() || saving) {
      return;
    }
    setSaving(true);
    try {
      const lead = await addLead({
        companyName: form.companyName.trim(),
        industry: form.industry,
        city: form.city,
        website: form.website,
        facebookUrl: form.facebookUrl,
        instagramUrl: form.instagramUrl,
        linkedinUrl: form.linkedinUrl,
        publicEmail: form.publicEmail,
        publicPhone: form.publicPhone,
        source: form.source,
        sourceUrl: form.sourceUrl,
        notes: form.notes
      });
      router.push(`/leads/${lead.id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <div>
        <Link href="/leads" className="inline-flex items-center gap-2 text-sm font-medium text-accent">
          <ArrowLeft className="h-4 w-4" />
          Back to leads
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-normal text-ink">New lead</h1>
        <p className="mt-1 text-sm text-muted">Create a manual lead for research, scoring, and outreach.</p>
      </div>

      <Panel>
        <PanelHeader title="Lead details" subtitle="Only company name is required" />
        <form onSubmit={submit} className="grid gap-4 p-4 md:grid-cols-2">
          <Field label="Company name">
            <Input value={form.companyName} onChange={(event) => update("companyName", event.target.value)} required />
          </Field>
          <Field label="Industry">
            <Input value={form.industry} onChange={(event) => update("industry", event.target.value)} />
          </Field>
          <Field label="City">
            <Input value={form.city} onChange={(event) => update("city", event.target.value)} />
          </Field>
          <Field label="Website">
            <Input value={form.website} onChange={(event) => update("website", event.target.value)} />
          </Field>
          <Field label="Facebook URL">
            <Input value={form.facebookUrl} onChange={(event) => update("facebookUrl", event.target.value)} />
          </Field>
          <Field label="Instagram URL">
            <Input value={form.instagramUrl} onChange={(event) => update("instagramUrl", event.target.value)} />
          </Field>
          <Field label="LinkedIn URL">
            <Input value={form.linkedinUrl} onChange={(event) => update("linkedinUrl", event.target.value)} />
          </Field>
          <Field label="Public email">
            <Input value={form.publicEmail} onChange={(event) => update("publicEmail", event.target.value)} />
          </Field>
          <Field label="Public phone">
            <Input value={form.publicPhone} onChange={(event) => update("publicPhone", event.target.value)} />
          </Field>
          <Field label="Source">
            <Input value={form.source} onChange={(event) => update("source", event.target.value)} />
          </Field>
          <Field label="Source URL">
            <Input value={form.sourceUrl} onChange={(event) => update("sourceUrl", event.target.value)} />
          </Field>
          <div className="md:col-span-2">
            <Field label="Notes">
              <Textarea value={form.notes} onChange={(event) => update("notes", event.target.value)} />
            </Field>
          </div>
          <div className="flex justify-end md:col-span-2">
            <Button type="submit" disabled={saving || !form.companyName.trim()}>
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save lead"}
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
