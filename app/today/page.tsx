"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarClock, CheckCircle2, ExternalLink, Plus, RefreshCw, Send, Trophy } from "lucide-react";
import { MessageActions } from "@/components/message-actions";
import { useLeadData } from "@/components/lead-data-provider";
import { Badge, PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { followUpStepLabels, leadStatusLabels } from "@/lib/constants";
import { addDays, endOfUtcDay, formatDateTime, isDueToday, isOverdue, startOfUtcDay } from "@/lib/date-utils";
import { getLeadBadges, getTodayActionQueue } from "@/lib/sales-actions";

type QueueFilter = "all" | "overdue" | "today" | "ready" | "messages" | "proposals";

export default function TodayPage() {
  const {
    leads,
    analyses,
    messages,
    followUps,
    activities,
    markFollowUpDone,
    rescheduleFollowUp,
    updateLeadStatus,
    markContacted,
    generateMessages,
    pendingAction
  } = useLeadData();
  const [now] = React.useState(() => Date.now());
  const [queueFilter, setQueueFilter] = React.useState<QueueFilter>("all");
  const queue = getTodayActionQueue({ leads, analyses, messages, followUps, now });
  const todayStart = startOfUtcDay(now);
  const todayEnd = endOfUtcDay(now);
  const dueOrOverdue = followUps.filter(
    (followUp) => followUp.status === "open" && followUp.dueAt <= todayEnd
  );
  const readyToContact = leads.filter(
    (lead) =>
      ["new", "research", "ready_to_contact"].includes(lead.status) &&
      (lead.leadScore ?? 0) >= 50 &&
      !["won", "lost", "do_not_contact"].includes(lead.status)
  );
  const highScore = leads.filter((lead) => (lead.leadScore ?? 0) >= 80 && !["won", "lost", "do_not_contact"].includes(lead.status));
  const messagesReady = messages.filter((message) => message.status !== "sent_manually" && !message.sentManuallyAt);
  const proposalsWaiting = leads.filter((lead) => lead.status === "proposal_sent");
  const todaysActivities = activities.filter((activity) => activity.createdAt >= todayStart && activity.createdAt <= todayEnd);
  const progress = {
    contacts: todaysActivities.filter((activity) => activity.description.toLowerCase().includes("contacted")).length,
    followUps: todaysActivities.filter((activity) => activity.type === "follow_up_done").length,
    copied: todaysActivities.filter((activity) => activity.type === "message_copied").length,
    proposals: todaysActivities.filter((activity) => activity.description.toLowerCase().includes("proposal")).length,
    won: todaysActivities.filter((activity) => activity.description.toLowerCase().includes("won")).length
  };

  const filteredQueue = queue.filter((item) => {
    if (queueFilter === "all") return true;
    if (queueFilter === "overdue") return item.followUp ? isOverdue(item.followUp.dueAt, now) : false;
    if (queueFilter === "today") return item.followUp ? isDueToday(item.followUp.dueAt, now) : false;
    if (queueFilter === "ready") return ["ready_to_contact", "copy_send_message", "generate_message"].includes(item.action.actionType);
    if (queueFilter === "messages") return item.action.actionType === "copy_send_message";
    if (queueFilter === "proposals") return item.lead.status === "proposal_sent" || item.action.actionType === "proposal_follow_up";
    return true;
  });

  const summaryCards = [
    { label: "Overdue follow-ups", value: dueOrOverdue.filter((item) => isOverdue(item.dueAt, now)).length, filter: "overdue" as QueueFilter },
    { label: "Due today", value: dueOrOverdue.filter((item) => isDueToday(item.dueAt, now)).length, filter: "today" as QueueFilter },
    { label: "Ready to contact", value: readyToContact.length, filter: "ready" as QueueFilter },
    { label: "High-score leads", value: highScore.length, filter: "ready" as QueueFilter },
    { label: "Messages ready", value: messagesReady.length, filter: "messages" as QueueFilter },
    { label: "Proposals waiting", value: proposalsWaiting.length, filter: "proposals" as QueueFilter }
  ];

  return (
    <div className="mx-auto grid max-w-7xl gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">Today</h1>
          <p className="mt-1 text-sm text-muted">
            {new Date(now).toLocaleDateString()} - Prvo follow-upi, zatim novi kontakti.
          </p>
        </div>
        <Button variant="secondary" onClick={() => window.location.reload()}>
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {summaryCards.map((card) => (
          <button
            key={card.label}
            className={`rounded-md border px-4 py-3 text-left shadow-sm transition ${
              queueFilter === card.filter ? "border-blue-200 bg-blue-50" : "border-line bg-white hover:bg-slate-50"
            }`}
            onClick={() => setQueueFilter(card.filter)}
            type="button"
          >
            <p className="text-xs font-medium text-muted">{card.label}</p>
            <p className="mt-2 text-2xl font-semibold text-ink">{card.value}</p>
          </button>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Panel>
          <PanelHeader
            title="Action queue"
            subtitle={`${filteredQueue.length} prioritized actions`}
            action={
              queueFilter !== "all" ? (
                <Button variant="ghost" size="sm" onClick={() => setQueueFilter("all")}>
                  Show all
                </Button>
              ) : null
            }
          />
          <div className="grid gap-3 p-3">
            {filteredQueue.map((item) => {
              const badges = getLeadBadges(item.lead, item.analysis, messages, followUps, now).slice(0, 4);
              return (
                <div key={item.id} className="rounded-md border border-line bg-white p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={item.action.priorityRank <= 2 ? "bg-red-50 text-danger" : "bg-blue-50 text-accent"}>
                          {item.action.label}
                        </Badge>
                        <StatusBadge status={item.lead.status} label={leadStatusLabels[item.lead.status]} />
                        <PriorityBadge priority={item.lead.priority} />
                        <Badge className="bg-slate-100 text-slate-700">Score {item.lead.leadScore ?? item.analysis?.leadScore ?? "-"}</Badge>
                      </div>
                      <Link href={`/leads/${item.lead.id}`} className="mt-3 block text-lg font-semibold text-ink hover:text-accent">
                        {item.lead.companyName}
                      </Link>
                      <p className="mt-1 text-sm text-muted">
                        {[item.lead.city, item.lead.industry].filter(Boolean).join(" / ") || "No city or industry"}
                      </p>
                      {item.lead.suggestedOffer || item.analysis?.suggestedOffer ? (
                        <p className="mt-2 text-sm leading-6 text-ink">{item.lead.suggestedOffer || item.analysis?.suggestedOffer}</p>
                      ) : null}
                      <p className="mt-2 text-sm text-muted">{item.reason}</p>
                      {item.followUp ? (
                        <p className="mt-2 text-xs text-muted">
                          {followUpStepLabels[item.followUp.step]} - {formatDateTime(item.followUp.dueAt)}
                        </p>
                      ) : item.lead.nextFollowUpAt ? (
                        <p className="mt-2 text-xs text-muted">Next follow-up: {formatDateTime(item.lead.nextFollowUpAt)}</p>
                      ) : null}
                      {item.analysis?.bestChannel ? (
                        <p className="mt-1 text-xs text-muted">Best channel: {item.analysis.bestChannel}</p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-1">
                        {badges.map((badge) => (
                          <Badge key={badge.label} className="bg-slate-100 text-slate-700">{badge.label}</Badge>
                        ))}
                      </div>
                    </div>
                    <div className="grid gap-2 lg:min-w-56">
                      <Link href={`/leads/${item.lead.id}`}>
                        <Button variant="secondary" className="w-full">
                          <ExternalLink className="h-4 w-4" />
                          Open lead
                        </Button>
                      </Link>
                      {item.message ? <MessageActions message={item.message} compact /> : null}
                      {!item.message && item.action.actionType === "generate_message" ? (
                        <Button
                          variant="secondary"
                          disabled={pendingAction === `messages:${item.lead.id}`}
                          onClick={() => generateMessages(item.lead.id)}
                        >
                          Generate messages
                        </Button>
                      ) : null}
                      {item.action.followUpId ? (
                        <div className="flex gap-2">
                          <Button
                            className="flex-1"
                            variant="secondary"
                            disabled={pendingAction === `followup:${item.action.followUpId}`}
                            onClick={() => item.action.followUpId && markFollowUpDone(item.action.followUpId)}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Complete
                          </Button>
                          <Button
                            className="flex-1"
                            variant="ghost"
                            disabled={pendingAction === `followup:reschedule:${item.action.followUpId}`}
                            onClick={() =>
                              item.action.followUpId &&
                              rescheduleFollowUp(item.action.followUpId, addDays(now, 1), item.followUp?.notes)
                            }
                          >
                            <CalendarClock className="h-4 w-4" />
                            Tomorrow
                          </Button>
                        </div>
                      ) : null}
                      <div className="grid grid-cols-2 gap-2">
                        <Button variant="ghost" size="sm" disabled={pendingAction === `status:${item.lead.id}`} onClick={() => updateLeadStatus(item.lead.id, "replied")}>Replied</Button>
                        <Button variant="ghost" size="sm" disabled={pendingAction === `status:${item.lead.id}`} onClick={() => updateLeadStatus(item.lead.id, "proposal_sent")}>Proposal</Button>
                        <Button variant="ghost" size="sm" disabled={pendingAction === `contacted:${item.lead.id}`} onClick={() => markContacted(item.lead.id)}>
                          <Send className="h-3.5 w-3.5" />
                          Contacted
                        </Button>
                        <Button variant="ghost" size="sm" disabled={pendingAction === `status:${item.lead.id}`} onClick={() => updateLeadStatus(item.lead.id, "won")}>
                          <Trophy className="h-3.5 w-3.5" />
                          Won
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            {filteredQueue.length === 0 ? (
              <div className="rounded-md border border-dashed border-line bg-slate-50 p-8 text-center">
                <p className="text-sm font-medium text-ink">
                  Nema hitnih follow-upa. Sljedeci najbolji korak: kontaktiraj 5 high-score leadova ili importaj novi CSV.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Link href="/leads">
                    <Button variant="secondary">View ready leads</Button>
                  </Link>
                  <Link href="/imports">
                    <Button variant="secondary">Import leads</Button>
                  </Link>
                  <Link href="/leads/new">
                    <Button>
                      <Plus className="h-4 w-4" />
                      Add lead manually
                    </Button>
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </Panel>

        <div className="grid content-start gap-5">
          <Panel>
            <PanelHeader title="Daily progress" subtitle="Best-effort from activity timeline" />
            <div className="grid gap-2 p-3">
              {[
                ["Contacts made", progress.contacts],
                ["Follow-ups completed", progress.followUps],
                ["Messages copied", progress.copied],
                ["Proposals sent", progress.proposals],
                ["Won leads", progress.won]
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between rounded-md border border-line bg-white px-3 py-2 text-sm">
                  <span className="text-muted">{label}</span>
                  <span className="font-semibold text-ink">{value}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Morning order" />
            <div className="grid gap-2 p-4 text-sm text-muted">
              <p>1. Finish overdue follow-ups.</p>
              <p>2. Complete today follow-ups.</p>
              <p>3. Copy and send prepared messages manually.</p>
              <p>4. Work high-score ready leads.</p>
              <p>5. Research missing contact paths.</p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
