"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpDown, Download, ExternalLink, Search, Send, Sparkles } from "lucide-react";
import { AddLeadDialog } from "@/components/add-lead-dialog";
import { useLeadData } from "@/components/lead-data-provider";
import { LeadStatusSelect } from "@/components/lead-status-select";
import { MessageActions } from "@/components/message-actions";
import { Badge, PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { endOfUtcDay } from "@/lib/date-utils";
import { leadsToCsv } from "@/lib/export";
import { formatCurrency, leadStatusLabels, leadStatuses } from "@/lib/lead-rules";
import { getBestMessageForLead, getLeadBadges } from "@/lib/sales-actions";
import { hasContactPath, isReadyToContact, needsResearch } from "@/lib/sales";
import type { LeadPriority, LeadStatus } from "@/lib/types";

export default function LeadsPage() {
  const { leads, analyses, followUps, messages, analyzeLead, generateMessages, markContacted, updateLeadStatus, pendingAction } = useLeadData();
  const [now] = React.useState(() => Date.now());
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<LeadStatus | "all">("all");
  const [priority, setPriority] = React.useState<LeadPriority | "all">("all");
  const [industry, setIndustry] = React.useState("all");
  const [quality, setQuality] = React.useState<
    "all" | "today" | "needs_research" | "ready_to_contact" | "no_contact" | "high_score" | "followup_due"
  >("all");
  const [sortDirection, setSortDirection] = React.useState<"desc" | "asc">("desc");

  const industries = React.useMemo(
    () => Array.from(new Set(leads.map((lead) => lead.industry).filter(Boolean))).sort(),
    [leads]
  );

  const filtered = React.useMemo(() => {
    return leads
      .filter((lead) => lead.companyName.toLowerCase().includes(query.trim().toLowerCase()))
      .filter((lead) => (status === "all" ? true : lead.status === status))
      .filter((lead) => (priority === "all" ? true : lead.priority === priority))
      .filter((lead) => (industry === "all" ? true : lead.industry === industry))
      .filter((lead) => {
        const latestAnalysis = analyses.find((analysis) => analysis.leadId === lead.id);
        if (quality === "needs_research") return needsResearch(lead, latestAnalysis);
        if (quality === "ready_to_contact") return isReadyToContact(lead, latestAnalysis);
        if (quality === "no_contact") return !hasContactPath(lead);
        if (quality === "high_score") return (lead.leadScore ?? latestAnalysis?.leadScore ?? 0) >= 80;
        if (quality === "followup_due") {
          return followUps.some((followUp) => followUp.leadId === lead.id && followUp.status === "open" && followUp.dueAt <= endOfUtcDay(now));
        }
        if (quality === "today") {
          const hasDueFollowUp = followUps.some(
            (followUp) => followUp.leadId === lead.id && followUp.status === "open" && followUp.dueAt <= endOfUtcDay(now)
          );
          const hasMessageReady = messages.some(
            (message) => message.leadId === lead.id && message.status !== "sent_manually" && !message.sentManuallyAt
          );
          const score = lead.leadScore ?? latestAnalysis?.leadScore ?? 0;
          return hasDueFollowUp || (hasMessageReady && score >= 50) || (score >= 80 && lead.status === "ready_to_contact");
        }
        return true;
      })
      .sort((left, right) =>
        sortDirection === "desc"
          ? (right.leadScore ?? 0) - (left.leadScore ?? 0)
          : (left.leadScore ?? 0) - (right.leadScore ?? 0)
      );
  }, [analyses, followUps, industry, leads, messages, now, priority, quality, query, sortDirection, status]);

  function setQuickFilter(next: typeof quality, nextStatus: LeadStatus | "all" = "all") {
    setQuality(next);
    setStatus(nextStatus);
    setPriority("all");
    setIndustry("all");
  }

  function exportVisibleLeads() {
    const csv = leadsToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `deweb-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">Leads</h1>
          <p className="mt-1 text-sm text-muted">Search, filter, sort, and open lead detail for manual outreach.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportVisibleLeads} disabled={filtered.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <AddLeadDialog />
        </div>
      </div>

      <Panel>
        <PanelHeader title="Lead list" subtitle={`${filtered.length} of ${leads.length} visible`} />
        <div className="flex flex-wrap gap-2 border-b border-line px-4 py-3">
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("all")}>All</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("today")}>Today</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("needs_research")}>Needs research</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("ready_to_contact")}>Ready to contact</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("high_score")}>High score</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("all", "contacted")}>Contacted</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("all", "replied")}>Replied</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("all", "proposal_sent")}>Proposal sent</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("followup_due")}>Follow-up due</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("all", "won")}>Won</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("all", "lost")}>Lost</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuickFilter("all", "do_not_contact")}>Do not contact</Button>
          <Button variant="ghost" size="sm" onClick={() => { setStatus("all"); setPriority("all"); setIndustry("all"); setQuality("all"); setQuery(""); }}>
            Clear
          </Button>
        </div>
        <div className="grid gap-3 border-b border-line p-4 lg:grid-cols-[1fr_180px_160px_180px_180px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search company name"
              className="pl-9"
            />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value as LeadStatus | "all")}>
            <option value="all">All statuses</option>
            {leadStatuses.map((item) => (
              <option key={item} value={item}>
                {leadStatusLabels[item]}
              </option>
            ))}
          </Select>
          <Select value={priority} onChange={(event) => setPriority(event.target.value as LeadPriority | "all")}>
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
          <Select value={industry} onChange={(event) => setIndustry(event.target.value)}>
            <option value="all">All industries</option>
            {industries.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
          <Select value={quality} onChange={(event) => setQuality(event.target.value as typeof quality)}>
            <option value="all">All lead quality</option>
            <option value="needs_research">Needs research</option>
            <option value="ready_to_contact">Ready to contact</option>
            <option value="no_contact">No contact path</option>
            <option value="today">Today</option>
            <option value="high_score">High score</option>
            <option value="followup_due">Follow-up due</option>
          </Select>
          <Button
            variant="secondary"
            onClick={() => setSortDirection((current) => (current === "desc" ? "asc" : "desc"))}
          >
            <ArrowUpDown className="h-4 w-4" />
            Score {sortDirection}
          </Button>
        </div>
        <div className="overflow-x-auto thin-scrollbar">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-normal text-muted">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Context</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Offer</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Move</th>
                <th className="px-4 py-3">Quick action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((lead) => {
                const latestAnalysis = analyses.find((analysis) => analysis.leadId === lead.id);
                const leadMessages = messages.filter((message) => message.leadId === lead.id);
                const bestMessage = getBestMessageForLead(lead, leadMessages, latestAnalysis);
                const badges = getLeadBadges(
                  lead,
                  latestAnalysis,
                  leadMessages,
                  followUps.filter((followUp) => followUp.leadId === lead.id),
                  now
                ).slice(0, 4);
                return (
                <tr key={lead.id} className="bg-white align-top">
                  <td className="px-4 py-3">
                    <Link href={`/leads/${lead.id}`} className="font-medium text-ink hover:text-accent">
                      {lead.companyName}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <p className="text-xs text-muted">{lead.city || "No city"}</p>
                      {badges.map((badge) => (
                        <Badge key={badge.label} className="bg-slate-100 text-slate-700">{badge.label}</Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">
                    <p>{lead.industry || "-"}</p>
                    <p className="mt-1 text-xs">{hasContactPath(lead) ? lead.publicEmail || lead.publicPhone || lead.website : "No contact path"}</p>
                    <p className="mt-1 text-xs">{formatCurrency(lead.estimatedValue)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={lead.status} label={leadStatusLabels[lead.status]} />
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={lead.priority} />
                  </td>
                  <td className="px-4 py-3 font-semibold text-ink">{lead.leadScore ?? "-"}</td>
                  <td className="max-w-72 px-4 py-3 text-muted">
                    <p className="line-clamp-3">{lead.suggestedOffer || latestAnalysis?.suggestedOffer || "-"}</p>
                    {lead.sourceUrl ? (
                      <a href={lead.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-accent">
                        Source <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    <p>Next: {lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt).toLocaleDateString() : "-"}</p>
                    <p className="mt-1">Last: {lead.lastContactedAt ? new Date(lead.lastContactedAt).toLocaleDateString() : "-"}</p>
                  </td>
                  <td className="min-w-40 px-4 py-3">
                    <LeadStatusSelect leadId={lead.id} value={lead.status} />
                  </td>
                  <td className="min-w-56 px-4 py-3">
                    <div className="grid gap-2">
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/leads/${lead.id}`}>
                          <Button variant="secondary" size="sm">Open</Button>
                        </Link>
                        <Button variant="secondary" size="sm" disabled={pendingAction === `analyze:${lead.id}`} onClick={() => analyzeLead(lead.id)}>
                          <Sparkles className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="secondary" size="sm" disabled={pendingAction === `messages:${lead.id}`} onClick={() => generateMessages(lead.id)}>
                          Generate
                        </Button>
                        <Button variant="secondary" size="sm" disabled={pendingAction === `contacted:${lead.id}`} onClick={() => markContacted(lead.id)}>
                          <Send className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      {bestMessage.message ? <MessageActions message={bestMessage.message} compact /> : null}
                      <div className="flex flex-wrap gap-2">
                        <Button variant="ghost" size="sm" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "won")}>Won</Button>
                        <Button variant="ghost" size="sm" disabled={pendingAction === `status:${lead.id}`} onClick={() => updateLeadStatus(lead.id, "lost")}>Lost</Button>
                      </div>
                    </div>
                  </td>
                </tr>
              );
              })}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-muted">
                    No leads match these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
