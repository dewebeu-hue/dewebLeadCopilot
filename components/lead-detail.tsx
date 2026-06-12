"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Mail,
  Phone,
  Send,
  Sparkles,
  XCircle
} from "lucide-react";
import { useLeadData } from "@/components/lead-data-provider";
import { LeadStatusSelect } from "@/components/lead-status-select";
import { MessageActions } from "@/components/message-actions";
import { Badge, PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { followUpStepLabels } from "@/lib/constants";
import { addDays, formatDateInputValue, formatDateTime } from "@/lib/date-utils";
import { getMessageTypeLabel } from "@/lib/local-ai";
import { leadStatusLabels } from "@/lib/lead-rules";
import { getBestMessageForLead, getLeadBadges, getNextBestAction } from "@/lib/sales-actions";
import { needsResearch } from "@/lib/sales";
import type { FollowUp } from "@/lib/types";

function LeadFollowUpItem({ followUp }: { followUp: FollowUp }) {
  const { markFollowUpDone, rescheduleFollowUp, cancelFollowUp, pendingAction } = useLeadData();
  const [dateValue, setDateValue] = React.useState(() => formatDateInputValue(followUp.dueAt));

  return (
    <div className="rounded-md border border-line bg-white p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-ink">{followUp.notes}</p>
          <p className="mt-1 text-xs text-muted">{followUpStepLabels[followUp.step]} - {formatDateTime(followUp.dueAt)}</p>
        </div>
        <Badge className="bg-slate-100 text-slate-700">{followUp.status}</Badge>
      </div>
      {followUp.status === "open" ? (
        <div className="mt-3 grid gap-2">
          <Input type="date" value={dateValue} onChange={(event) => setDateValue(event.target.value)} />
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pendingAction === `followup:reschedule:${followUp.id}`}
              onClick={() => rescheduleFollowUp(followUp.id, Date.parse(`${dateValue}T09:00:00`), followUp.notes)}
            >
              <CalendarClock className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={pendingAction === `followup:${followUp.id}`}
              onClick={() => markFollowUpDone(followUp.id)}
            >
              <CheckCircle2 className="h-4 w-4" />
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={pendingAction === `followup:cancel:${followUp.id}`}
              onClick={() => cancelFollowUp(followUp.id)}
            >
              <XCircle className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function LeadDetail({ id }: { id: string }) {
  const {
    getLeadById,
    analyses,
    messages,
    activities,
    followUps,
    updateLead,
    analyzeLead,
    generateMessages,
    markContacted,
    createFollowUp,
    updateLeadStatus,
    pendingAction,
    isLoading
  } = useLeadData();
  const [newFollowUpDate, setNewFollowUpDate] = React.useState(() => formatDateInputValue(addDays(Date.now(), 3)));
  const [newFollowUpNote, setNewFollowUpNote] = React.useState("Custom follow-up");
  const lead = getLeadById(id);
  if (!lead && isLoading) {
    return (
      <div className="mx-auto grid max-w-3xl gap-4">
        <Link href="/leads" className="inline-flex items-center gap-2 text-sm font-medium text-accent">
          <ArrowLeft className="h-4 w-4" />
          Back to leads
        </Link>
        <Panel className="p-8 text-center">
          <h1 className="text-xl font-semibold text-ink">Loading lead...</h1>
          <p className="mt-2 text-sm text-muted">Fetching the latest workspace data.</p>
        </Panel>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="mx-auto grid max-w-3xl gap-4">
        <Link href="/leads" className="inline-flex items-center gap-2 text-sm font-medium text-accent">
          <ArrowLeft className="h-4 w-4" />
          Back to leads
        </Link>
        <Panel className="p-8 text-center">
          <h1 className="text-xl font-semibold text-ink">Lead not found</h1>
          <p className="mt-2 text-sm text-muted">This lead may have been removed or local state was reset.</p>
        </Panel>
      </div>
    );
  }

  const analysis = analyses.find((item) => item.leadId === lead.id);
  const leadMessages = messages.filter((message) => message.leadId === lead.id);
  const leadActivities = activities.filter((activity) => activity.leadId === lead.id);
  const leadFollowUps = followUps.filter((followUp) => followUp.leadId === lead.id);
  const bestMessage = getBestMessageForLead(lead, leadMessages, analysis);
  const nextBestAction = getNextBestAction(lead, analysis, leadMessages, leadFollowUps);
  const salesBadges = getLeadBadges(lead, analysis, leadMessages, leadFollowUps);
  const leadId = lead.id;
  const needsResearchBadge = needsResearch(lead, analysis);
  const breakdown: Array<[string, number, number]> = analysis?.scoreBreakdown
    ? [
        ["Business fit", analysis.scoreBreakdown.businessFit, 25],
        ["Visible need", analysis.scoreBreakdown.visibleNeed, 25],
        ["Reachability", analysis.scoreBreakdown.reachability, 20],
        ["Deal potential", analysis.scoreBreakdown.dealPotential, 20],
        ["Timing", analysis.scoreBreakdown.timing, 10]
      ]
    : [];

  async function scheduleFollowUp() {
    if (!lead) {
      return;
    }
    await createFollowUp(lead.id, Date.parse(`${newFollowUpDate}T09:00:00`), newFollowUpNote);
    setNewFollowUpNote("Custom follow-up");
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href="/leads" className="inline-flex items-center gap-2 text-sm font-medium text-accent">
            <ArrowLeft className="h-4 w-4" />
            Back to leads
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-normal text-ink">{lead.companyName}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={lead.status} label={leadStatusLabels[lead.status]} />
            <PriorityBadge priority={lead.priority} />
            <Badge className="bg-slate-100 text-slate-700">Score {lead.leadScore ?? "-"}</Badge>
            {analysis?.dataConfidence ? <Badge className="bg-blue-50 text-accent">Confidence {analysis.dataConfidence}</Badge> : null}
            {needsResearchBadge ? <Badge className="bg-amber-50 text-warning">Needs research</Badge> : null}
            {lead.doNotContact ? <Badge className="bg-zinc-200 text-zinc-700">Do not contact</Badge> : null}
            {salesBadges
              .filter((badge) => !["Needs research", "Do not contact"].includes(badge.label))
              .slice(0, 4)
              .map((badge) => (
                <Badge
                  key={badge.label}
                  className={
                    badge.tone === "red"
                      ? "bg-red-50 text-danger"
                      : badge.tone === "green"
                        ? "bg-green-50 text-success"
                        : badge.tone === "amber"
                          ? "bg-amber-50 text-warning"
                          : badge.tone === "blue"
                            ? "bg-blue-50 text-accent"
                            : "bg-slate-100 text-slate-700"
                  }
                >
                  {badge.label}
                </Badge>
              ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={pendingAction === `analyze:${lead.id}`} onClick={() => analyzeLead(lead.id)}>
            <Sparkles className="h-4 w-4" />
            Analyze lead
          </Button>
          <Button
            variant="secondary"
            disabled={pendingAction === `messages:${lead.id}`}
            onClick={() => generateMessages(lead.id)}
          >
            <Mail className="h-4 w-4" />
            Generate messages
          </Button>
          <Button disabled={pendingAction === `contacted:${lead.id}`} onClick={() => markContacted(lead.id)}>
            <Send className="h-4 w-4" />
            Mark contacted
          </Button>
        </div>
      </div>

      <Panel>
        <div className="grid gap-4 p-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-xs font-medium uppercase text-muted">Next best action</p>
            <p className="mt-1 text-lg font-semibold text-ink">{nextBestAction.label}</p>
            <p className="mt-1 text-sm text-muted">{nextBestAction.description}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {nextBestAction.actionType === "analyze_lead" ? (
              <Button variant="secondary" disabled={pendingAction === `analyze:${lead.id}`} onClick={() => analyzeLead(lead.id)}>
                <Sparkles className="h-4 w-4" />
                Analyze
              </Button>
            ) : null}
            {nextBestAction.actionType === "generate_message" ? (
              <Button variant="secondary" disabled={pendingAction === `messages:${lead.id}`} onClick={() => generateMessages(lead.id)}>
                <Mail className="h-4 w-4" />
                Generate messages
              </Button>
            ) : null}
            {bestMessage.message ? <MessageActions message={bestMessage.message} compact /> : null}
          </div>
        </div>
      </Panel>

      <Panel>
        <div className="grid gap-4 p-4 md:grid-cols-3">
          <div>
            <p className="text-xs font-medium uppercase text-muted">Contact</p>
            <p className="mt-1 text-sm font-medium text-ink">{lead.publicEmail || lead.publicPhone || "No contact yet"}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-muted">Observed problem</p>
            <p className="mt-1 text-sm text-ink">{lead.observedProblem || "Run analysis to fill this."}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase text-muted">Next follow-up</p>
            <p className="mt-1 text-sm text-ink">
              {lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).toLocaleString() : "Not scheduled"}
            </p>
          </div>
          <div className="md:col-span-3">
            <p className="text-xs font-medium uppercase text-muted">Suggested offer</p>
            <p className="mt-1 text-sm text-ink">{lead.suggestedOffer || "Generate analysis to define the offer."}</p>
          </div>
        </div>
      </Panel>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="grid gap-5">
          <Panel>
            <PanelHeader title="Lead information" subtitle="Core fields for manual qualification" />
            <div className="grid gap-4 p-4 md:grid-cols-2">
              <Field label="Status">
                <LeadStatusSelect leadId={lead.id} value={lead.status} />
              </Field>
              <Field label="Estimated value">
                <Input
                  type="number"
                  value={lead.estimatedValue ?? ""}
                  onChange={(event) =>
                    updateLead(lead.id, {
                      estimatedValue: event.target.value ? Number(event.target.value) : null
                    })
                  }
                />
              </Field>
              <Field label="Industry">
                <Input value={lead.industry} onChange={(event) => updateLead(lead.id, { industry: event.target.value })} />
              </Field>
              <Field label="City">
                <Input value={lead.city} onChange={(event) => updateLead(lead.id, { city: event.target.value })} />
              </Field>
              <Field label="Website">
                <Input value={lead.website} onChange={(event) => updateLead(lead.id, { website: event.target.value })} />
              </Field>
              <Field label="Public email">
                <Input value={lead.publicEmail} onChange={(event) => updateLead(lead.id, { publicEmail: event.target.value })} />
              </Field>
              <Field label="Public phone">
                <Input value={lead.publicPhone} onChange={(event) => updateLead(lead.id, { publicPhone: event.target.value })} />
              </Field>
              <Field label="Source URL">
                <Input value={lead.sourceUrl} onChange={(event) => updateLead(lead.id, { sourceUrl: event.target.value })} />
              </Field>
              <div className="md:col-span-2">
                <Field label="Notes">
                  <Textarea value={lead.notes} onChange={(event) => updateLead(leadId, { notes: event.target.value })} />
                </Field>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="AI analysis" subtitle="Structured recommendation stored per lead" />
            {analysis ? (
              <div className="grid gap-4 p-4">
                <div className="grid gap-3 md:grid-cols-4">
                  <div className="rounded-md bg-slate-50 p-3">
                    <p className="text-xs text-muted">Score</p>
                    <p className="mt-1 text-sm font-semibold text-ink">{analysis.leadScore}</p>
                  </div>
                  <div className="rounded-md bg-slate-50 p-3">
                    <p className="text-xs text-muted">Fit</p>
                    <p className="mt-1 text-sm font-semibold capitalize text-ink">{analysis.fit}</p>
                  </div>
                  <div className="rounded-md bg-slate-50 p-3">
                    <p className="text-xs text-muted">Channel</p>
                    <p className="mt-1 text-sm font-semibold capitalize text-ink">{analysis.bestChannel}</p>
                  </div>
                  <div className="rounded-md bg-slate-50 p-3">
                    <p className="text-xs text-muted">Price range</p>
                    <p className="mt-1 text-sm font-semibold text-ink">{analysis.offerPriceRange}</p>
                  </div>
                  <div className="rounded-md bg-slate-50 p-3">
                    <p className="text-xs text-muted">Data confidence</p>
                    <p className="mt-1 text-sm font-semibold text-ink">{analysis.dataConfidence ?? "-"}</p>
                  </div>
                </div>
                <div className="grid gap-3 text-sm leading-6 text-ink">
                  <p><span className="font-semibold">Main problem:</span> {analysis.mainProblem}</p>
                  <p><span className="font-semibold">Why now:</span> {analysis.whyNow}</p>
                  <p><span className="font-semibold">Suggested offer:</span> {analysis.suggestedOffer}</p>
                  <p><span className="font-semibold">Opening angle:</span> {analysis.openingAngle}</p>
                  <p><span className="font-semibold">Next action:</span> {analysis.recommendedFirstAction || analysis.nextStep}</p>
                </div>
                {analysis.suggestedPackage ? (
                  <div className="rounded-md border border-line bg-white p-3 text-sm">
                    <p className="font-semibold text-ink">{analysis.suggestedPackage.name}</p>
                    <p className="mt-1 text-muted">{analysis.suggestedPackage.description}</p>
                    <p className="mt-2 text-xs text-muted">
                      {analysis.suggestedPackage.estimatedPriceRange} · {analysis.suggestedPackage.deliveryEstimate}
                    </p>
                  </div>
                ) : null}
                {breakdown.length ? (
                  <div className="rounded-md border border-line bg-white">
                    <div className="border-b border-line px-3 py-2 text-sm font-semibold text-ink">Score breakdown</div>
                    <div className="divide-y divide-line">
                      {breakdown.map(([label, value, max]) => (
                        <div key={label} className="grid grid-cols-[1fr_auto] gap-3 px-3 py-2 text-sm">
                          <span className="text-muted">{label}</span>
                          <span className="font-medium text-ink">
                            {value}/{max}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-md border border-line bg-white p-3">
                    <p className="text-sm font-semibold text-ink">Personalization hooks</p>
                    {analysis.personalizationHooks?.length ? (
                      <ul className="mt-2 grid gap-1 text-sm text-muted">
                        {analysis.personalizationHooks.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-muted">No hooks yet.</p>
                    )}
                  </div>
                  <div className="rounded-md border border-line bg-white p-3">
                    <p className="text-sm font-semibold text-ink">Missing info</p>
                    {analysis.missingInfo?.length ? (
                      <ul className="mt-2 grid gap-1 text-sm text-muted">
                        {analysis.missingInfo.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-muted">No major gaps.</p>
                    )}
                  </div>
                </div>
                <div className="rounded-md border border-line bg-white p-3">
                  <p className="text-sm font-semibold text-ink">Risks</p>
                  <div className="mt-2 grid gap-1 text-sm text-muted">
                    {analysis.badFitReason ? <p>{analysis.badFitReason}</p> : null}
                    {analysis.risks.map((risk) => (
                      <p key={risk}>{risk}</p>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4">
                <p className="text-sm leading-6 text-muted">Run analysis to score this lead and create a suggested offer.</p>
              </div>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Generated messages" subtitle="Copy drafts and send manually outside the app" />
            <div className="grid gap-3 p-4">
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                Review every draft before sending. Outreach stays manual, and do-not-contact requests take priority.
              </div>
              {bestMessage.message ? (
                <div className="rounded-md border border-blue-200 bg-blue-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">Best message</p>
                      <p className="mt-1 text-xs text-muted">{bestMessage.reason}</p>
                    </div>
                    <Badge className="bg-blue-50 text-accent">{getMessageTypeLabel(bestMessage.message.type)}</Badge>
                  </div>
                  {bestMessage.message.subject ? (
                    <p className="mt-3 text-sm font-semibold text-ink">{bestMessage.message.subject}</p>
                  ) : null}
                  <p className="mt-3 text-sm leading-6 text-ink">{bestMessage.message.body}</p>
                  <div className="mt-3">
                    <MessageActions message={bestMessage.message} />
                  </div>
                </div>
              ) : null}
              {leadMessages.length ? (
                leadMessages.map((message) => (
                  <div key={message.id} className="rounded-md border border-line bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-blue-50 text-accent">{getMessageTypeLabel(message.type)}</Badge>
                        {message.channel ? <Badge className="bg-cyan-50 text-cyan-700">{message.channel}</Badge> : null}
                        {message.riskLevel ? <Badge className="bg-slate-100 text-slate-700">risk {message.riskLevel}</Badge> : null}
                        {message.isFallback ? <Badge className="bg-amber-50 text-warning">Fallback</Badge> : null}
                        <Badge className="bg-slate-100 text-slate-700">{message.status}</Badge>
                      </div>
                      <MessageActions message={message} compact />
                    </div>
                    {message.subject ? <p className="mt-3 text-sm font-semibold text-ink">{message.subject}</p> : null}
                    <p className="mt-3 text-sm leading-6 text-ink">{message.body}</p>
                    {message.whyThisMessage ? <p className="mt-3 text-xs text-muted">{message.whyThisMessage}</p> : null}
                    {message.validationWarnings?.length ? (
                      <p className="mt-2 text-xs text-warning">{message.validationWarnings.join(" ")}</p>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted">No message drafts yet.</p>
              )}
            </div>
          </Panel>
        </div>

        <div className="grid content-start gap-5">
          <Panel>
            <PanelHeader title="Contact paths" />
            <div className="grid gap-2 p-4 text-sm">
              {lead.publicEmail ? <a className="flex items-center gap-2 text-accent" href={`mailto:${lead.publicEmail}`}><Mail className="h-4 w-4" />{lead.publicEmail}</a> : null}
              {lead.publicPhone ? <a className="flex items-center gap-2 text-accent" href={`tel:${lead.publicPhone}`}><Phone className="h-4 w-4" />{lead.publicPhone}</a> : null}
              {lead.website ? <a className="flex items-center gap-2 text-accent" href={lead.website} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Website</a> : null}
              {lead.sourceUrl ? <a className="flex items-center gap-2 text-accent" href={lead.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Source</a> : null}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Follow-ups" subtitle="Next and all scheduled actions" />
            <div className="grid gap-3 p-3">
              <div className="rounded-md border border-line bg-slate-50 p-3">
                <p className="text-xs font-medium uppercase text-muted">Next</p>
                <p className="mt-1 text-sm font-medium text-ink">
                  {leadFollowUps.find((followUp) => followUp.status === "open")
                    ? formatDateTime(leadFollowUps.find((followUp) => followUp.status === "open")?.dueAt ?? null)
                    : "No open follow-up"}
                </p>
              </div>
              <div className="grid gap-2">
                <Input type="date" value={newFollowUpDate} onChange={(event) => setNewFollowUpDate(event.target.value)} />
                <Input value={newFollowUpNote} onChange={(event) => setNewFollowUpNote(event.target.value)} />
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pendingAction === `followup:create:${lead.id}`}
                  onClick={scheduleFollowUp}
                >
                  <CalendarPlus className="h-4 w-4" />
                  Schedule
                </Button>
              </div>
              {leadFollowUps.length ? (
                leadFollowUps.map((followUp) => <LeadFollowUpItem key={followUp.id} followUp={followUp} />)
              ) : (
                <p className="px-1 py-4 text-sm text-muted">No follow-ups scheduled.</p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Quick outcome" />
            <div className="grid grid-cols-2 gap-2 p-4">
              <Button variant="secondary" disabled={pendingAction === `contacted:${lead.id}`} onClick={() => markContacted(lead.id)}>Contacted</Button>
              <Button variant="secondary" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "replied")}>Replied</Button>
              <Button variant="secondary" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "proposal_sent")}>Proposal</Button>
              <Button variant="secondary" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "won")}>Won</Button>
              <Button variant="danger" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "lost")}>Lost</Button>
              <Button variant="danger" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "do_not_contact")}>DNC</Button>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Activity timeline" />
            <div className="grid gap-3 p-4">
              {leadActivities.length ? (
                leadActivities.map((item) => (
                  <div key={item.id} className="border-l-2 border-blue-100 pl-3">
                    <p className="text-sm text-ink">{item.description}</p>
                    <p className="mt-1 text-xs text-muted">{new Date(item.createdAt).toLocaleString()}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted">No activity yet.</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
