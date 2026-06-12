"use client";

import Link from "next/link";
import { ArrowRight, ClipboardCopy, Send, Sparkles } from "lucide-react";
import { useLeadData } from "@/components/lead-data-provider";
import { LeadStatusSelect } from "@/components/lead-status-select";
import { Badge, PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { isDueToday, isOverdue } from "@/lib/date-utils";
import { formatCurrency, getDashboardMetrics, getTopScoredLeads, leadStatusLabels } from "@/lib/lead-rules";
import { hasContactPath, needsResearch } from "@/lib/sales";

function Metric({
  label,
  value,
  tone = "neutral"
}: {
  label: string;
  value: number;
  tone?: "neutral" | "blue" | "green" | "amber";
}) {
  const toneClass = {
    neutral: "text-ink",
    blue: "text-accent",
    green: "text-success",
    amber: "text-warning"
  }[tone];

  return (
    <div className="rounded-lg border border-line bg-white px-4 py-3 shadow-sm">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tracking-normal ${toneClass}`}>{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { leads, analyses, followUps, messages, analyzeLead, generateMessages, copyMessage, pendingAction } = useLeadData();
  const metrics = getDashboardMetrics(leads, followUps);
  const topLeads = getTopScoredLeads(leads, 5);
  const highScoreUncontacted = leads
    .filter(
      (lead) =>
        (lead.leadScore ?? 0) >= 80 &&
        !["contacted", "replied", "proposal_sent", "won", "lost", "do_not_contact"].includes(lead.status)
    )
    .slice(0, 4);
  const missingContactCount = leads.filter((lead) => !hasContactPath(lead)).length;
  const researchNeeded = leads
    .filter((lead) => needsResearch(lead, analyses.find((analysis) => analysis.leadId === lead.id)))
    .slice(0, 4);
  const unhandledDrafts = messages
    .filter((message) => message.status === "draft")
    .filter((message) => !message.copiedAt && !message.sentManuallyAt)
    .slice(0, 4);
  const nextDraftLeadId = topLeads[0]?.id ?? leads[0]?.id ?? null;
  const todaysFollowUps = followUps
    .filter((followUp) => followUp.status === "open" && (isOverdue(followUp.dueAt) || isDueToday(followUp.dueAt)))
    .sort((left, right) => left.dueAt - right.dueAt)
    .slice(0, 5);
  const latestDraft = messages.find((message) => message.status === "draft");

  return (
    <div className="mx-auto grid max-w-7xl gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">Dashboard</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Manage research, outreach drafts, status movement, and follow-up focus from one working surface.
          </p>
        </div>
        <Button
          variant="secondary"
          className="w-fit"
          disabled={!nextDraftLeadId || pendingAction === `messages:${nextDraftLeadId}`}
          onClick={() => nextDraftLeadId && generateMessages(nextDraftLeadId)}
        >
          <Sparkles className="h-4 w-4" />
          Generate next draft
        </Button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <Metric label="Total leads" value={metrics.totalLeads} />
        <Metric label="Ready" value={metrics.readyToContact} tone="blue" />
        <Metric label="Contacted" value={metrics.contacted} />
        <Metric label="Replies" value={metrics.replies} tone="green" />
        <Metric label="Proposals" value={metrics.proposalsSent} tone="amber" />
        <Metric label="Won" value={metrics.won} tone="green" />
        <Metric label="Today" value={metrics.todaysFollowUps} tone="blue" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <Panel>
          <PanelHeader
            title="Top scored leads"
            subtitle="Highest-fit companies to contact or move forward"
            action={
              <Link href="/leads" className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                View leads <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="overflow-x-auto thin-scrollbar">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-normal text-muted">
                <tr>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Move</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {topLeads.map((lead) => (
                  <tr key={lead.id} className="bg-white">
                    <td className="px-4 py-3">
                      <Link href={`/leads/${lead.id}`} className="font-medium text-ink hover:text-accent">
                        {lead.companyName}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted">
                        {lead.industry || "Unknown industry"} · {lead.city || "No city"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={lead.status} label={leadStatusLabels[lead.status]} />
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-ink">{lead.leadScore ?? "-"}</td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={lead.priority} />
                    </td>
                    <td className="px-4 py-3 text-muted">{formatCurrency(lead.estimatedValue)}</td>
                    <td className="min-w-40 px-4 py-3">
                      <LeadStatusSelect leadId={lead.id} value={lead.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={pendingAction === `analyze:${lead.id}`}
                        onClick={() => analyzeLead(lead.id)}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Analyze
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="grid gap-5">
          <Panel>
            <PanelHeader
              title="Today's follow-ups"
              subtitle="Overdue and due today"
              action={
                <Link href="/today" className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                  Open Today <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="grid gap-2 p-3">
              {todaysFollowUps.length ? (
                todaysFollowUps.map((followUp) => (
                  <Link
                    key={followUp.id}
                    href={`/leads/${followUp.leadId}`}
                    className="rounded-md border border-line bg-white p-3 text-sm transition hover:border-blue-200 hover:bg-blue-50/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-ink">{followUp.leadName}</p>
                        <p className="mt-1 text-xs text-muted">{followUp.notes}</p>
                      </div>
                      <Badge className="bg-blue-50 text-accent">{followUp.step.replaceAll("_", " ")}</Badge>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="px-2 py-6 text-sm text-muted">No open follow-ups due right now.</p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="AI focus" subtitle="Action lists, not vanity metrics" />
            <div className="grid gap-4 p-4 text-sm">
              <div>
                <p className="font-medium text-ink">High-score not contacted</p>
                <div className="mt-2 grid gap-2">
                  {highScoreUncontacted.length ? (
                    highScoreUncontacted.map((lead) => (
                      <Link key={lead.id} href={`/leads/${lead.id}`} className="rounded-md border border-line px-3 py-2 hover:bg-blue-50/40">
                        {lead.companyName} <span className="text-muted">Score {lead.leadScore}</span>
                      </Link>
                    ))
                  ) : (
                    <p className="text-muted">No high-score leads waiting.</p>
                  )}
                </div>
              </div>
              <div>
                <p className="font-medium text-ink">Needs research</p>
                <div className="mt-2 grid gap-2">
                  {researchNeeded.length ? (
                    researchNeeded.map((lead) => (
                      <Link key={lead.id} href={`/leads/${lead.id}`} className="rounded-md border border-line px-3 py-2 hover:bg-blue-50/40">
                        {lead.companyName}
                      </Link>
                    ))
                  ) : (
                    <p className="text-muted">No obvious research gaps.</p>
                  )}
                </div>
              </div>
              <div>
                <p className="font-medium text-ink">Missing contact path</p>
                <p className="mt-1 text-muted">{missingContactCount} leads need website, email, phone, or social data.</p>
              </div>
              <div>
                <p className="font-medium text-ink">Drafts not copied/sent</p>
                <p className="mt-1 text-muted">{unhandledDrafts.length} message drafts are waiting for manual action.</p>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Draft clipboard" subtitle="Manual copy/send workflow only" />
            <div className="grid gap-3 p-4">
              {latestDraft ? (
                <>
                  <p className="rounded-md border border-line bg-slate-50 p-3 text-sm leading-6 text-ink">{latestDraft.body}</p>
                  <Button
                    variant="secondary"
                    disabled={pendingAction === `copy:${latestDraft.id}`}
                    onClick={() => copyMessage(latestDraft.id)}
                  >
                    <ClipboardCopy className="h-4 w-4" />
                    Copy draft
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm leading-6 text-muted">
                    Generate messages from a lead detail page, then copy and send them manually.
                  </p>
                  <Link href="/leads">
                    <Button variant="secondary" className="w-full">
                      <Send className="h-4 w-4" />
                      Choose lead
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
