import { addDays, isSameUtcDay } from "./date-utils";
import { leadStatusLabels, leadStatuses, priorityLabels } from "./constants";
import type { Activity, DashboardMetrics, FollowUp, FollowUpStep, Lead, LeadPriority, LeadStatus } from "./types";

export { addDays, isSameUtcDay } from "./date-utils";
export { followUpStepLabels, leadStatusLabels, leadStatuses, priorityLabels } from "./constants";

type TransitionActivity = Pick<Activity, "type" | "description">;

type StatusTransitionResult = {
  lead: Lead;
  followUps: FollowUp[];
  activities: TransitionActivity[];
};

const terminalStatuses: LeadStatus[] = ["won", "lost", "do_not_contact"];

export function getPriorityForScore(score: number): LeadPriority {
  if (score >= 80) {
    return "high";
  }
  if (score >= 50) {
    return "medium";
  }
  return "low";
}

export function getUpdatedLeadForStatus(lead: Lead, status: LeadStatus, now = Date.now()): Lead {
  return applyLeadStatusTransition(lead, status, [], now).lead;
}

function createFollowUpId(leadId: string, step: FollowUpStep, timestamp: number): string {
  return `fu_${leadId}_${step}_${timestamp}`;
}

export function buildContactFollowUp(lead: Lead, contactedAt = Date.now(), dueAt = addDays(contactedAt, 3)): FollowUp {
  return {
    id: createFollowUpId(lead.id, "first_follow_up", contactedAt),
    leadId: lead.id,
    leadName: lead.companyName,
    dueAt,
    step: "first_follow_up",
    status: "open",
    notes: "First follow-up after initial contact",
    createdAt: contactedAt,
    completedAt: null,
    cancelledAt: null
  };
}

export function buildProposalFollowUp(lead: Lead, proposalSentAt = Date.now(), dueAt = addDays(proposalSentAt, 3)): FollowUp {
  return {
    id: createFollowUpId(lead.id, "proposal_follow_up", proposalSentAt),
    leadId: lead.id,
    leadName: lead.companyName,
    dueAt,
    step: "proposal_follow_up",
    status: "open",
    notes: "Follow up on proposal",
    createdAt: proposalSentAt,
    completedAt: null,
    cancelledAt: null
  };
}

export function buildCustomFollowUp(lead: Lead, dueAt: number, notes: string, createdAt = Date.now()): FollowUp {
  return {
    id: createFollowUpId(lead.id, "custom_follow_up", createdAt),
    leadId: lead.id,
    leadName: lead.companyName,
    dueAt,
    step: "custom_follow_up",
    status: "open",
    notes: notes.trim() || "Custom follow-up",
    createdAt,
    completedAt: null,
    cancelledAt: null
  };
}

export function rescheduleFollowUp(followUp: FollowUp, dueAt: number, updatedAt = Date.now(), notes?: string): FollowUp {
  if (followUp.status !== "open") {
    return followUp;
  }

  return {
    ...followUp,
    dueAt,
    notes: notes?.trim() || followUp.notes,
    status: "open",
    completedAt: null,
    cancelledAt: null,
    createdAt: followUp.createdAt || updatedAt
  };
}

export function cancelFollowUp(followUp: FollowUp, cancelledAt = Date.now()): FollowUp {
  return {
    ...followUp,
    status: "cancelled",
    cancelledAt,
    completedAt: followUp.completedAt ?? null
  };
}

function earliestOpenFollowUpDue(followUps: FollowUp[], leadId: string): number | null {
  const open = followUps
    .filter((followUp) => followUp.leadId === leadId && followUp.status === "open")
    .sort((left, right) => left.dueAt - right.dueAt);
  return open[0]?.dueAt ?? null;
}

function hasOpenStep(followUps: FollowUp[], leadId: string, step: FollowUpStep): boolean {
  return followUps.some((followUp) => followUp.leadId === leadId && followUp.step === step && followUp.status === "open");
}

export function applyLeadStatusTransition(
  lead: Lead,
  status: LeadStatus,
  followUps: FollowUp[] = [],
  now = Date.now()
): StatusTransitionResult {
  let nextFollowUps = followUps;
  const activities: TransitionActivity[] = [];
  let nextLead: Lead = {
    ...lead,
    status,
    doNotContact: status === "do_not_contact" ? true : lead.doNotContact,
    updatedAt: now
  };

  if (status === "contacted") {
    const existingDueAt = earliestOpenFollowUpDue(followUps, lead.id) ?? lead.nextFollowUpAt;
    const dueAt = existingDueAt ?? addDays(now, 3);
    nextLead = {
      ...nextLead,
      lastContactedAt: now,
      nextFollowUpAt: dueAt
    };
    if (!followUps.some((followUp) => followUp.leadId === lead.id && followUp.status === "open")) {
      nextFollowUps = [buildContactFollowUp(nextLead, now, dueAt), ...nextFollowUps];
    }
    activities.push({
      type: "status_changed",
      description: "Lead marked as contacted. First follow-up scheduled in 3 days."
    });
  } else if (status === "replied") {
    activities.push({
      type: "status_changed",
      description: "Lead marked as replied. Review the conversation and choose the next step."
    });
  } else if (status === "proposal_sent") {
    const existingDueAt = followUps
      .filter((followUp) => followUp.leadId === lead.id && followUp.step === "proposal_follow_up" && followUp.status === "open")
      .sort((left, right) => left.dueAt - right.dueAt)[0]?.dueAt;
    const dueAt = existingDueAt ?? addDays(now, 3);
    nextLead = {
      ...nextLead,
      nextFollowUpAt: dueAt
    };
    if (!hasOpenStep(followUps, lead.id, "proposal_follow_up")) {
      nextFollowUps = [buildProposalFollowUp(nextLead, now, dueAt), ...nextFollowUps];
    }
    activities.push({
      type: "status_changed",
      description: "Proposal sent. Proposal follow-up scheduled in 3 days."
    });
  } else if (terminalStatuses.includes(status)) {
    let cancelledCount = 0;
    nextFollowUps = followUps.map((followUp) => {
      if (followUp.leadId !== lead.id || followUp.status !== "open") {
        return followUp;
      }
      cancelledCount += 1;
      return cancelFollowUp(followUp, now);
    });
    nextLead = {
      ...nextLead,
      nextFollowUpAt: null
    };
    activities.push({
      type: "status_changed",
      description:
        cancelledCount > 0
          ? `Lead marked as ${leadStatusLabels[status]}. Open follow-ups cancelled.`
          : `Lead marked as ${leadStatusLabels[status]}.`
    });
  } else {
    activities.push({
      type: "status_changed",
      description: `Status changed to ${leadStatusLabels[status]}.`
    });
  }

  return {
    lead: nextLead,
    followUps: nextFollowUps,
    activities
  };
}

export function resolveCompletedFollowUp(
  followUp: FollowUp,
  completedAt = Date.now()
): { completed: FollowUp; next: FollowUp | null } {
  if (followUp.status !== "open") {
    return { completed: followUp, next: null };
  }

  const completed: FollowUp = {
    ...followUp,
    status: "completed",
    completedAt,
    cancelledAt: null
  };

  const nextStep =
    followUp.step === "first_follow_up"
      ? "second_follow_up"
      : followUp.step === "second_follow_up"
        ? "no_response_review"
        : null;

  if (nextStep) {
    return {
      completed,
      next: {
        ...followUp,
        id: createFollowUpId(followUp.leadId, nextStep, completedAt),
        dueAt: addDays(completedAt, 7),
        step: nextStep,
        status: "open",
        notes: nextStep === "second_follow_up" ? "Second follow-up" : "Review lead after no response",
        createdAt: completedAt,
        completedAt: null,
        cancelledAt: null
      }
    };
  }

  return { completed, next: null };
}

export function getNextOpenFollowUp(followUps: FollowUp[], leadId: string): FollowUp | null {
  return (
    followUps
      .filter((followUp) => followUp.leadId === leadId && followUp.status === "open")
      .sort((left, right) => left.dueAt - right.dueAt)[0] ?? null
  );
}

export function getDashboardMetrics(
  leads: Lead[],
  followUps: FollowUp[],
  now = Date.now()
): DashboardMetrics {
  return {
    totalLeads: leads.length,
    readyToContact: leads.filter((lead) => lead.status === "ready_to_contact").length,
    contacted: leads.filter((lead) => lead.status === "contacted").length,
    replies: leads.filter((lead) => lead.status === "replied").length,
    proposalsSent: leads.filter((lead) => lead.status === "proposal_sent").length,
    won: leads.filter((lead) => lead.status === "won").length,
    todaysFollowUps: followUps.filter(
      (followUp) => followUp.status === "open" && isSameUtcDay(followUp.dueAt, now)
    ).length
  };
}

export function getTopScoredLeads(leads: Lead[], limit = 5): Lead[] {
  return [...leads]
    .filter((lead) => typeof lead.leadScore === "number")
    .sort((left, right) => (right.leadScore ?? 0) - (left.leadScore ?? 0))
    .slice(0, limit);
}

export function formatCurrency(value: number | null): string {
  if (value === null) {
    return "-";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0
  }).format(value);
}
