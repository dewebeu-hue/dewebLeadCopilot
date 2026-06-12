import { describe, expect, it } from "vitest";
import {
  getBestMessageForLead,
  getLeadBadges,
  getNextBestAction,
  getTodayActionQueue,
  isLeadStale
} from "./sales-actions";
import type { FollowUp, GeneratedMessage, Lead, LeadAnalysis } from "./types";

const now = Date.UTC(2026, 5, 12, 9, 0, 0);
const day = 24 * 60 * 60 * 1000;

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
  status: "ready_to_contact",
  priority: "high",
  leadScore: 86,
  observedProblem: "Weak inquiry path",
  suggestedOffer: "Landing page and inquiry form",
  estimatedValue: 2400,
  lastContactedAt: null,
  nextFollowUpAt: null,
  notes: "",
  doNotContact: false,
  createdAt: now - day,
  updatedAt: now - day
};

function message(type: GeneratedMessage["type"], overrides: Partial<GeneratedMessage> = {}): GeneratedMessage {
  return {
    id: `message_${type}`,
    leadId: baseLead.id,
    type,
    channel: type === "facebook_message" ? "facebook" : type === "phone_script" ? "phone" : "email",
    subject: "Subject",
    body: `${type} body`,
    status: "draft",
    createdAt: now,
    copiedAt: null,
    sentManuallyAt: null,
    ...overrides
  };
}

function followUp(overrides: Partial<FollowUp> = {}): FollowUp {
  return {
    id: "fu_1",
    leadId: baseLead.id,
    leadName: baseLead.companyName,
    dueAt: now - day,
    step: "first_follow_up",
    status: "open",
    notes: "Follow up",
    createdAt: now - 4 * day,
    completedAt: null,
    cancelledAt: null,
    ...overrides
  };
}

const analysis: LeadAnalysis = {
  id: "analysis_1",
  leadId: baseLead.id,
  leadScore: 86,
  fit: "excellent",
  mainProblem: "Weak inquiry path",
  whyNow: "Recent projects visible",
  suggestedOffer: "Landing page and inquiry form",
  offerPriceRange: "EUR 2,000-3,000",
  bestChannel: "facebook",
  openingAngle: "Portfolio compliment",
  risks: [],
  nextStep: "Send intro",
  dataConfidence: 80,
  createdAt: now
};

describe("sales action helpers", () => {
  it("chooses the best draft message with score, channel, and status context", () => {
    const firstContact = getBestMessageForLead(
      baseLead,
      [message("direct_offer"), message("soft_intro"), message("facebook_message")],
      analysis
    );
    expect(firstContact.message?.type).toBe("soft_intro");
    expect(firstContact.reason).toContain("first contact");

    const highScore = getBestMessageForLead(
      { ...baseLead, status: "ready_to_contact" },
      [message("direct_offer"), message("facebook_message")],
      analysis
    );
    expect(highScore.message?.type).toBe("direct_offer");

    const contacted = getBestMessageForLead(
      { ...baseLead, status: "contacted" },
      [message("soft_intro"), message("follow_up")],
      analysis
    );
    expect(contacted.message?.type).toBe("follow_up");

    const none = getBestMessageForLead(baseLead, [], analysis);
    expect(none.message).toBeNull();
    expect(none.reason).toContain("No draft");
  });

  it("returns next best action in the requested priority order", () => {
    expect(getNextBestAction(baseLead, analysis, [], [followUp()], now)).toMatchObject({
      actionType: "overdue_follow_up",
      priorityRank: 1
    });

    expect(getNextBestAction({ ...baseLead, status: "replied" }, analysis, [], [], now)).toMatchObject({
      actionType: "reply_next_step",
      primaryButtonLabel: "Send proposal"
    });

    expect(getNextBestAction(baseLead, analysis, [message("soft_intro")], [], now)).toMatchObject({
      actionType: "copy_send_message",
      primaryButtonLabel: "Copy + mark sent"
    });

    expect(getNextBestAction({ ...baseLead, publicEmail: "", website: "", facebookUrl: "" }, analysis, [], [], now)).toMatchObject({
      actionType: "research_contact"
    });
  });

  it("detects stale leads and useful badges deterministically", () => {
    expect(isLeadStale({ ...baseLead, status: "new", createdAt: now - 15 * day }, [], now)).toBe(true);
    expect(isLeadStale({ ...baseLead, status: "proposal_sent", updatedAt: now - 8 * day }, [], now)).toBe(true);

    const badges = getLeadBadges(baseLead, analysis, [message("soft_intro")], [followUp({ dueAt: now })], now).map(
      (badge) => badge.label
    );
    expect(badges).toEqual(expect.arrayContaining(["High score", "Ready to contact", "Message ready", "Follow-up due"]));
  });

  it("builds a prioritized Today action queue", () => {
    const leads: Lead[] = [
      baseLead,
      { ...baseLead, id: "lead_2", companyName: "Reply Co", status: "replied", leadScore: 70, priority: "medium" },
      { ...baseLead, id: "lead_3", companyName: "Research Co", publicEmail: "", website: "", leadScore: 65, priority: "medium" }
    ];
    const queue = getTodayActionQueue({
      leads,
      analyses: [analysis, { ...analysis, id: "analysis_2", leadId: "lead_2", leadScore: 70 }],
      messages: [message("soft_intro")],
      followUps: [followUp()],
      now
    });

    expect(queue.map((item) => item.action.actionType).slice(0, 4)).toEqual([
      "overdue_follow_up",
      "reply_next_step",
      "copy_send_message",
      "research_contact"
    ]);
  });
});
