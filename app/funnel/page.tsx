"use client";

import * as React from "react";
import Link from "next/link";
import { Mail, Phone, Send, Sparkles, Trophy } from "lucide-react";
import { MessageActions } from "@/components/message-actions";
import { useLeadData } from "@/components/lead-data-provider";
import { LeadStatusSelect } from "@/components/lead-status-select";
import { Badge, PriorityBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { leadStatusLabels, leadStatuses } from "@/lib/lead-rules";
import { formatCurrency } from "@/lib/lead-rules";
import { getBestMessageForLead, getLeadBadges, getNextBestAction, priorityWeight } from "@/lib/sales-actions";
import { isOverdue } from "@/lib/date-utils";

export default function FunnelPage() {
  const {
    leads,
    analyses,
    messages,
    followUps,
    generateMessages,
    markContacted,
    updateLeadStatus,
    pendingAction
  } = useLeadData();
  const [now] = React.useState(() => Date.now());

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-full gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-normal text-ink">Funnel</h1>
        <p className="mt-1 text-sm text-muted">Pipeline scan: urgent follow-ups first, then high-score leads.</p>
      </div>

      <div role="region" aria-label="Funnel board" className="min-w-0 overflow-x-auto overflow-y-visible pb-4 thin-scrollbar">
        <div data-testid="funnel-board-track" className="flex min-w-max gap-4 pr-2">
          {leadStatuses.map((status) => {
            const columnLeads = leads
              .filter((lead) => lead.status === status)
              .sort((left, right) => {
                const leftOverdue = followUps.some(
                  (followUp) => followUp.leadId === left.id && followUp.status === "open" && isOverdue(followUp.dueAt, now)
                );
                const rightOverdue = followUps.some(
                  (followUp) => followUp.leadId === right.id && followUp.status === "open" && isOverdue(followUp.dueAt, now)
                );
                if (leftOverdue !== rightOverdue) return leftOverdue ? -1 : 1;
                return (
                  priorityWeight(right.priority) - priorityWeight(left.priority) ||
                  (right.leadScore ?? 0) - (left.leadScore ?? 0) ||
                  right.createdAt - left.createdAt
                );
              });
            const totalValue = columnLeads.reduce((sum, lead) => sum + (lead.estimatedValue ?? 0), 0);
            return (
              <Panel
                key={status}
                aria-label={`${leadStatusLabels[status]} funnel column`}
                className="w-[320px] shrink-0 shadow-sm"
              >
                <div className="border-b border-line px-4 py-3">
                  <h2 className="text-base font-semibold text-ink">{leadStatusLabels[status]}</h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="rounded-md bg-slate-100 px-2 py-1">{columnLeads.length} leads</span>
                    <span className="rounded-md bg-slate-100 px-2 py-1">{formatCurrency(totalValue)}</span>
                  </div>
                </div>
                <div className="grid max-h-[70vh] content-start gap-3 overflow-y-auto p-3 thin-scrollbar">
                  {columnLeads.map((lead) => {
                    const analysis = analyses.find((item) => item.leadId === lead.id);
                    const leadMessages = messages.filter((message) => message.leadId === lead.id);
                    const leadFollowUps = followUps.filter((followUp) => followUp.leadId === lead.id);
                    const bestMessage = getBestMessageForLead(lead, leadMessages, analysis);
                    const nextAction = getNextBestAction(lead, analysis, leadMessages, leadFollowUps, now);
                    const badges = getLeadBadges(lead, analysis, leadMessages, leadFollowUps, now).slice(0, 4);
                    return (
                      <article
                        key={lead.id}
                        data-testid={`funnel-card-${lead.id}`}
                        className="rounded-md border border-line bg-white p-4 break-words"
                      >
                        <Link
                          href={`/leads/${lead.id}`}
                          className="block text-base font-semibold leading-6 text-ink hover:text-accent"
                        >
                          {lead.companyName}
                        </Link>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                          <span>{lead.industry || "Unknown industry"}</span>
                          <span>Score {lead.leadScore ?? "-"}</span>
                          <PriorityBadge priority={lead.priority} />
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <Badge className="bg-blue-50 text-accent">{nextAction.label}</Badge>
                          {badges.map((badge) => (
                            <Badge key={badge.label} className="bg-slate-100 text-slate-700">
                              {badge.label}
                            </Badge>
                          ))}
                        </div>

                        <div className="mt-3 grid gap-1.5 text-xs leading-5 text-muted">
                          {lead.publicEmail ? (
                            <span className="inline-flex items-center gap-1 break-all text-accent">
                              <Mail className="h-3.5 w-3.5 shrink-0" />
                              {lead.publicEmail}
                            </span>
                          ) : null}
                          {lead.publicPhone ? (
                            <span className="inline-flex items-center gap-1 break-all text-accent">
                              <Phone className="h-3.5 w-3.5 shrink-0" />
                              {lead.publicPhone}
                            </span>
                          ) : null}
                          {!lead.publicEmail && !lead.publicPhone ? <span>No direct contact path</span> : null}
                        </div>

                        <p className="mt-3 whitespace-normal text-sm leading-6 text-muted">
                          {lead.suggestedOffer || analysis?.suggestedOffer || lead.notes || "No offer suggestion yet."}
                        </p>

                        {lead.nextFollowUpAt ? (
                          <p className="mt-3 text-xs font-medium text-ink">
                            Next follow-up: {new Date(lead.nextFollowUpAt).toLocaleDateString()}
                          </p>
                        ) : null}

                        <div className="mt-4 grid gap-3">
                          <div className="flex flex-wrap gap-2">
                            <Link href={`/leads/${lead.id}`}>
                              <Button variant="secondary" size="sm">Open lead</Button>
                            </Link>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={pendingAction === `messages:${lead.id}`}
                              onClick={() => generateMessages(lead.id)}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Generate message
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={pendingAction === `contacted:${lead.id}`}
                              onClick={() => markContacted(lead.id)}
                            >
                              <Send className="h-3.5 w-3.5" />
                              Mark contacted
                            </Button>
                          </div>

                          {bestMessage.message ? <MessageActions message={bestMessage.message} compact /> : null}

                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={pendingAction === `status:${lead.id}`}
                              onClick={() => updateLeadStatus(lead.id, "proposal_sent")}
                            >
                              Proposal
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={pendingAction === `status:${lead.id}`}
                              onClick={() => updateLeadStatus(lead.id, "won")}
                            >
                              <Trophy className="h-3.5 w-3.5" />
                              Won
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={pendingAction === `status:${lead.id}`}
                              onClick={() => updateLeadStatus(lead.id, "lost")}
                            >
                              Lost
                            </Button>
                          </div>

                          <div className="grid gap-1.5">
                            <p className="text-xs font-medium text-muted">Move status</p>
                            <LeadStatusSelect leadId={lead.id} value={lead.status} className="h-9 w-full text-sm" />
                          </div>
                        </div>
                      </article>
                    );
                  })}
                  {columnLeads.length === 0 ? (
                    <p className="rounded-md border border-dashed border-line bg-white/70 px-4 py-8 text-center text-sm leading-6 text-muted">
                      No leads in this stage.
                    </p>
                  ) : null}
                </div>
              </Panel>
            );
          })}
        </div>
      </div>
    </div>
  );
}
