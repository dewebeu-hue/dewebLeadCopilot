"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarClock, CheckCircle2, XCircle } from "lucide-react";
import { MessageActions } from "@/components/message-actions";
import { useLeadData } from "@/components/lead-data-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { followUpStepLabels } from "@/lib/constants";
import { formatDateInputValue, formatDateTime, formatRelativeDueDate, isDueToday, isOverdue } from "@/lib/date-utils";
import { leadStatusLabels } from "@/lib/lead-rules";
import { getBestMessageForLead } from "@/lib/sales-actions";
import type { FollowUp, FollowUpStatus } from "@/lib/types";

function FollowUpCard({ followUp }: { followUp: FollowUp }) {
  const { leads, analyses, messages, markFollowUpDone, rescheduleFollowUp, cancelFollowUp, updateLeadStatus, pendingAction } = useLeadData();
  const [dateValue, setDateValue] = React.useState(() => formatDateInputValue(followUp.dueAt));
  const lead = leads.find((item) => item.id === followUp.leadId);
  const analysis = analyses.find((item) => item.leadId === followUp.leadId);
  const bestMessage = lead ? getBestMessageForLead(lead, messages.filter((message) => message.leadId === lead.id), analysis).message : null;
  const nextText =
    followUp.step === "first_follow_up"
      ? "Completing creates second follow-up in 7 days."
      : followUp.step === "second_follow_up"
        ? "Completing creates no-response review in 7 days."
        : "Completing will not create an automatic follow-up.";

  async function reschedule() {
    await rescheduleFollowUp(followUp.id, Date.parse(`${dateValue}T09:00:00`), followUp.notes);
  }

  return (
    <div className="rounded-md border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/leads/${followUp.leadId}`} className="font-medium text-ink hover:text-accent">
            {followUp.leadName}
          </Link>
          <p className="mt-1 text-sm text-muted">{followUp.notes}</p>
          {lead ? (
            <p className="mt-1 text-xs text-muted">
              Score {lead.leadScore ?? analysis?.leadScore ?? "-"} - {leadStatusLabels[lead.status]} - {lead.suggestedOffer || analysis?.suggestedOffer || "No offer yet"}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted">{formatDateTime(followUp.dueAt)}</p>
          {followUp.status === "open" ? <p className="mt-2 text-xs text-muted">{nextText}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className="bg-slate-100 text-slate-700">{followUpStepLabels[followUp.step]}</Badge>
          <Badge
            className={
              followUp.status === "completed"
                ? "bg-green-50 text-success"
                : followUp.status === "cancelled"
                  ? "bg-zinc-200 text-zinc-700"
                  : isOverdue(followUp.dueAt)
                    ? "bg-red-50 text-danger"
                    : "bg-blue-50 text-accent"
            }
          >
            {followUp.status === "open" ? formatRelativeDueDate(followUp.dueAt) : followUp.status}
          </Badge>
        </div>
      </div>

      {followUp.status === "open" ? (
        <div className="mt-4 grid gap-2">
          {bestMessage ? <MessageActions message={bestMessage} compact /> : null}
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
            <Input type="date" value={dateValue} onChange={(event) => setDateValue(event.target.value)} />
            <Button
              variant="secondary"
              size="sm"
              disabled={pendingAction === `followup:reschedule:${followUp.id}`}
              onClick={reschedule}
            >
              <CalendarClock className="h-4 w-4" />
              Reschedule
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pendingAction === `followup:${followUp.id}`}
              onClick={() => markFollowUpDone(followUp.id)}
            >
              <CheckCircle2 className="h-4 w-4" />
              Complete
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={pendingAction === `followup:cancel:${followUp.id}`}
              onClick={() => cancelFollowUp(followUp.id)}
            >
              <XCircle className="h-4 w-4" />
              Cancel
            </Button>
          </div>
          {lead ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "replied")}>Mark replied</Button>
              <Button variant="ghost" size="sm" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "won")}>Won</Button>
              <Button variant="ghost" size="sm" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "lost")}>Lost</Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function FollowUpsPage() {
  const { followUps } = useLeadData();
  const [status, setStatus] = React.useState<FollowUpStatus | "all">("open");
  const [step, setStep] = React.useState("all");
  const [now] = React.useState(() => Date.now());

  const filtered = followUps
    .filter((followUp) => (status === "all" ? true : followUp.status === status))
    .filter((followUp) => (step === "all" ? true : followUp.step === step))
    .sort((left, right) => left.dueAt - right.dueAt);
  const open = filtered.filter((followUp) => followUp.status === "open");
  const overdue = open.filter((followUp) => isOverdue(followUp.dueAt, now));
  const dueToday = open.filter((followUp) => isDueToday(followUp.dueAt, now));
  const upcoming = open.filter((followUp) => !isOverdue(followUp.dueAt, now) && !isDueToday(followUp.dueAt, now));
  const closed = filtered.filter((followUp) => followUp.status !== "open").slice(0, 10);
  const sections = [
    { title: "Overdue", items: overdue },
    { title: "Due today", items: dueToday },
    { title: "Upcoming", items: upcoming },
    { title: "Closed", items: closed }
  ].filter((section) => section.items.length || status !== "open");

  return (
    <div className="mx-auto grid max-w-7xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-normal text-ink">Follow-ups</h1>
        <p className="mt-1 text-sm text-muted">Work overdue, due today, upcoming, completed, and cancelled follow-ups.</p>
      </div>

      <Panel>
        <PanelHeader title="Filters" subtitle={`${filtered.length} items visible`} />
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select value={status} onChange={(event) => setStatus(event.target.value as FollowUpStatus | "all")}>
            <option value="open">Open</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="all">All statuses</option>
          </Select>
          <Select value={step} onChange={(event) => setStep(event.target.value)}>
            <option value="all">All steps</option>
            {Object.entries(followUpStepLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        {sections.map((section) => (
          <Panel key={section.title}>
            <PanelHeader title={section.title} subtitle={`${section.items.length} items`} />
            <div className="grid gap-3 p-3">
              {section.items.map((followUp) => (
                <FollowUpCard key={followUp.id} followUp={followUp} />
              ))}
              {section.items.length === 0 ? <p className="px-2 py-8 text-center text-sm text-muted">Nothing here.</p> : null}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
