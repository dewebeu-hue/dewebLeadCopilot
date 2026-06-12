"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLeadData } from "@/components/lead-data-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";

export function AddLeadDialog({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { addLead } = useLeadData();
  const [open, setOpen] = React.useState(false);
  const [companyName, setCompanyName] = React.useState("");
  const [industry, setIndustry] = React.useState("");
  const [city, setCity] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [publicEmail, setPublicEmail] = React.useState("");
  const [sourceUrl, setSourceUrl] = React.useState("");
  const [priority, setPriority] = React.useState<"low" | "medium" | "high">("medium");
  const [notes, setNotes] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  function reset() {
    setCompanyName("");
    setIndustry("");
    setCity("");
    setWebsite("");
    setPublicEmail("");
    setSourceUrl("");
    setPriority("medium");
    setNotes("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyName.trim() || creating) {
      return;
    }
    setCreating(true);
    try {
      const lead = await addLead({
        companyName: companyName.trim(),
        industry,
        city,
        website,
        publicEmail,
        sourceUrl,
        priority,
        notes
      });
      reset();
      setOpen(false);
      router.push(`/leads/${lead.id}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} size={compact ? "icon" : "md"} title="Add lead">
        <Plus className="h-4 w-4" />
        {compact ? null : "Add lead"}
      </Button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/24 px-4 py-10 backdrop-blur-sm">
          <form
            onSubmit={submit}
            className="w-full max-w-2xl rounded-lg border border-line bg-white shadow-2xl"
            aria-label="Add lead"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Add lead</h2>
                <p className="text-sm text-muted">Create a manual lead for research and outreach.</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close add lead dialog">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              <Field label="Company name">
                <Input value={companyName} onChange={(event) => setCompanyName(event.target.value)} required />
              </Field>
              <Field label="Industry">
                <Input value={industry} onChange={(event) => setIndustry(event.target.value)} />
              </Field>
              <Field label="City">
                <Input value={city} onChange={(event) => setCity(event.target.value)} />
              </Field>
              <Field label="Website">
                <Input value={website} onChange={(event) => setWebsite(event.target.value)} />
              </Field>
              <Field label="Public email">
                <Input value={publicEmail} onChange={(event) => setPublicEmail(event.target.value)} />
              </Field>
              <Field label="Priority">
                <Select value={priority} onChange={(event) => setPriority(event.target.value as typeof priority)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </Select>
              </Field>
              <Field label="Source URL">
                <Input value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Notes">
                  <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} />
                </Field>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating || !companyName.trim()}>
                {creating ? "Creating..." : "Create lead"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
