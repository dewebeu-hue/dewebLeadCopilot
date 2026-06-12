import { describe, expect, it } from "vitest";
import {
  applyLeadStatusTransition,
  buildContactFollowUp,
  buildProposalFollowUp,
  cancelFollowUp,
  getDashboardMetrics,
  getPriorityForScore,
  getTopScoredLeads,
  getUpdatedLeadForStatus,
  rescheduleFollowUp,
  resolveCompletedFollowUp
} from "./lead-rules";
import type { FollowUp, Lead } from "./types";

const now = Date.UTC(2026, 5, 12, 9, 0, 0);
const threeDays = 3 * 24 * 60 * 60 * 1000;
const sevenDays = 7 * 24 * 60 * 60 * 1000;

const baseLead: Lead = {
  id: "lead_1",
  companyName: "Studio Forma",
  industry: "Architecture",
  city: "Zagreb",
  website: "https://studio-forma.example",
  facebookUrl: "",
  instagramUrl: "",
  linkedinUrl: "",
  publicEmail: "hello@studio-forma.example",
  publicPhone: "",
  source: "Manual",
  sourceUrl: "https://studio-forma.example",
  status: "new",
  priority: "medium",
  leadScore: null,
  observedProblem: "",
  suggestedOffer: "",
  estimatedValue: 1800,
  lastContactedAt: null,
  nextFollowUpAt: null,
  notes: "",
  doNotContact: false,
  createdAt: now,
  updatedAt: now
};

describe("lead business rules", () => {
  it("maps lead scores into low, medium, and high priority bands", () => {
    expect(getPriorityForScore(49)).toBe("low");
    expect(getPriorityForScore(50)).toBe("medium");
    expect(getPriorityForScore(79)).toBe("medium");
    expect(getPriorityForScore(80)).toBe("high");
  });

  it("sets a three-day numeric follow-up timestamp when a lead is marked contacted", () => {
    const updated = getUpdatedLeadForStatus(baseLead, "contacted", now);

    expect(updated.status).toBe("contacted");
    expect(updated.lastContactedAt).toBe(now);
    expect(updated.nextFollowUpAt).toBe(now + threeDays);
  });

  it("does not overwrite an existing follow-up when a lead is marked contacted", () => {
    const existingFollowUp = now + sevenDays;
    const updated = getUpdatedLeadForStatus({ ...baseLead, nextFollowUpAt: existingFollowUp }, "contacted", now);

    expect(updated.nextFollowUpAt).toBe(existingFollowUp);
  });

  it("creates the initial contact follow-up three days after contact", () => {
    const followUp = buildContactFollowUp(baseLead, now);

    expect(followUp.leadId).toBe(baseLead.id);
    expect(followUp.dueAt).toBe(now + threeDays);
    expect(followUp.step).toBe("first_follow_up");
    expect(followUp.status).toBe("open");
  });

  it("advances first and second follow-ups, then opens a no-response review", () => {
    const first: FollowUp = {
      id: "fu_1",
      leadId: baseLead.id,
      leadName: baseLead.companyName,
      dueAt: now + threeDays,
      step: "first_follow_up",
      status: "open",
      notes: "First follow-up",
      createdAt: now,
      completedAt: null,
      cancelledAt: null
    };

    const afterFirst = resolveCompletedFollowUp(first, now + threeDays);
    expect(afterFirst.completed.status).toBe("completed");
    expect(afterFirst.next?.dueAt).toBe(now + threeDays + sevenDays);
    expect(afterFirst.next?.step).toBe("second_follow_up");

    const afterSecond = resolveCompletedFollowUp(afterFirst.next!, now + threeDays + sevenDays);
    expect(afterSecond.completed.status).toBe("completed");
    expect(afterSecond.next?.step).toBe("no_response_review");
    expect(afterSecond.next?.dueAt).toBe(now + threeDays + sevenDays + sevenDays);

    const afterReview = resolveCompletedFollowUp(afterSecond.next!, now + threeDays + sevenDays + sevenDays);
    expect(afterReview.completed.status).toBe("completed");
    expect(afterReview.next).toBeNull();
  });

  it("schedules proposal follow-up and cancels open follow-ups on terminal outcomes", () => {
    const proposal = applyLeadStatusTransition(baseLead, "proposal_sent", [], now);

    expect(proposal.lead.status).toBe("proposal_sent");
    expect(proposal.lead.nextFollowUpAt).toBe(now + threeDays);
    expect(proposal.followUps).toHaveLength(1);
    expect(proposal.followUps[0]).toMatchObject({
      step: "proposal_follow_up",
      status: "open",
      dueAt: now + threeDays
    });

    const won = applyLeadStatusTransition(proposal.lead, "won", proposal.followUps, now + 60_000);

    expect(won.lead.status).toBe("won");
    expect(won.lead.nextFollowUpAt).toBeNull();
    expect(won.followUps[0]).toMatchObject({
      status: "cancelled",
      cancelledAt: now + 60_000
    });
    expect(won.activities[0].description).toContain("Open follow-ups cancelled");
  });

  it("reschedules and cancels follow-ups without losing completion history", () => {
    const followUp = buildProposalFollowUp(baseLead, now);
    const rescheduled = rescheduleFollowUp(followUp, now + sevenDays, now + 10_000, "Moved after client reply");
    const cancelled = cancelFollowUp(rescheduled, now + 20_000);

    expect(rescheduled).toMatchObject({
      dueAt: now + sevenDays,
      notes: "Moved after client reply",
      status: "open",
      completedAt: null
    });
    expect(cancelled).toMatchObject({
      status: "cancelled",
      cancelledAt: now + 20_000,
      completedAt: null
    });
  });

  it("does not reopen closed follow-ups", () => {
    const cancelled = cancelFollowUp(buildProposalFollowUp(baseLead, now), now + 20_000);
    const rescheduled = rescheduleFollowUp(cancelled, now + sevenDays, now + 30_000);
    const completed = resolveCompletedFollowUp(cancelled, now + 40_000);

    expect(rescheduled).toBe(cancelled);
    expect(completed.completed).toBe(cancelled);
    expect(completed.next).toBeNull();
  });

  it("calculates dashboard metrics and top scored leads from timestamp follow-ups", () => {
    const leads: Lead[] = [
      baseLead,
      { ...baseLead, id: "lead_2", companyName: "Beta", status: "ready_to_contact", leadScore: 88, priority: "high" },
      { ...baseLead, id: "lead_3", companyName: "Gamma", status: "won", leadScore: 95, priority: "high" }
    ];
    const followUps: FollowUp[] = [
      {
        id: "fu_today",
        leadId: "lead_2",
        leadName: "Beta",
        dueAt: now + 2 * 60 * 60 * 1000,
        step: "first_follow_up",
        status: "open",
        notes: "Follow up",
        createdAt: now,
        completedAt: null,
        cancelledAt: null
      }
    ];

    expect(getDashboardMetrics(leads, followUps, now)).toMatchObject({
      totalLeads: 3,
      readyToContact: 1,
      won: 1,
      todaysFollowUps: 1
    });
    expect(getTopScoredLeads(leads, 2).map((lead) => lead.companyName)).toEqual(["Gamma", "Beta"]);
  });
});
