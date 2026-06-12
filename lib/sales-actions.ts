import { dayMs, endOfUtcDay, formatRelativeDueDate, isDueToday, isOverdue } from "./date-utils";
import { followUpStepLabels, leadStatusLabels } from "./constants";
import { hasContactPath, needsResearch } from "./sales";
import type { FollowUp, GeneratedMessage, Lead, LeadAnalysis, LeadPriority, LeadStatus, MessageType } from "./types";

export type SalesActionType =
  | "none"
  | "overdue_follow_up"
  | "due_today_follow_up"
  | "proposal_follow_up"
  | "reply_next_step"
  | "ready_to_contact"
  | "copy_send_message"
  | "analyze_lead"
  | "generate_message"
  | "research_contact"
  | "low_score_review"
  | "stale_lead";

export type SalesAction = {
  actionType: SalesActionType;
  label: string;
  description: string;
  primaryButtonLabel: string;
  priorityRank: number;
  followUpId?: string;
  messageId?: string;
};

export type BestMessageResult = {
  message: GeneratedMessage | null;
  reason: string;
};

export type LeadBadge = {
  label: string;
  tone: "neutral" | "blue" | "green" | "amber" | "red" | "zinc";
};

export type TodayActionQueueItem = {
  id: string;
  lead: Lead;
  analysis?: LeadAnalysis;
  action: SalesAction;
  followUp?: FollowUp;
  message?: GeneratedMessage | null;
  reason: string;
};

const activeContactStatuses: LeadStatus[] = ["new", "research", "ready_to_contact"];
const terminalStatuses: LeadStatus[] = ["won", "lost", "do_not_contact"];

function scoreForLead(lead: Lead, analysis?: Pick<LeadAnalysis, "leadScore">): number {
  return lead.leadScore ?? analysis?.leadScore ?? 0;
}

function openLeadFollowUps(followUps: FollowUp[], leadId: string): FollowUp[] {
  return followUps
    .filter((followUp) => followUp.leadId === leadId && followUp.status === "open")
    .sort((left, right) => left.dueAt - right.dueAt);
}

function unsentDrafts(messages: GeneratedMessage[], leadId: string): GeneratedMessage[] {
  return messages
    .filter((message) => message.leadId === leadId && message.status !== "sent_manually" && !message.sentManuallyAt)
    .sort((left, right) => right.createdAt - left.createdAt);
}

function action(
  actionType: SalesActionType,
  label: string,
  description: string,
  primaryButtonLabel: string,
  priorityRank: number,
  extra: Partial<SalesAction> = {}
): SalesAction {
  return { actionType, label, description, primaryButtonLabel, priorityRank, ...extra };
}

export function getBestMessageForLead(
  lead: Lead,
  messages: GeneratedMessage[],
  latestAnalysis?: Pick<LeadAnalysis, "bestChannel" | "leadScore"> | null
): BestMessageResult {
  const drafts = unsentDrafts(messages, lead.id);
  if (!drafts.length) {
    return { message: null, reason: "No draft message exists yet." };
  }

  const byType = (type: MessageType) => drafts.find((message) => message.type === type);
  const firstContact = activeContactStatuses.includes(lead.status);
  const contacted = ["contacted", "replied", "proposal_sent"].includes(lead.status);
  const score = scoreForLead(lead, latestAnalysis ?? undefined);

  if (firstContact) {
    const softIntro = byType("soft_intro");
    if (softIntro) {
      return { message: softIntro, reason: "Selected for first contact." };
    }
  }

  if (score >= 80) {
    const directOffer = byType("direct_offer");
    if (directOffer) {
      return { message: directOffer, reason: "High-score lead; direct offer is strongest." };
    }
  }

  if (latestAnalysis?.bestChannel === "facebook") {
    const facebookMessage = byType("facebook_message");
    if (facebookMessage) {
      return { message: facebookMessage, reason: "Best channel is Facebook." };
    }
  }

  if (latestAnalysis?.bestChannel === "phone") {
    const phoneScript = byType("phone_script");
    if (phoneScript) {
      return { message: phoneScript, reason: "Best channel is phone." };
    }
  }

  if (contacted) {
    const followUp = byType("follow_up");
    if (followUp) {
      return { message: followUp, reason: "Lead was already contacted, so follow-up copy is best." };
    }
  }

  return { message: drafts[0], reason: "Using the newest available draft." };
}

export function isLeadStale(lead: Lead, followUps: FollowUp[] = [], now = Date.now()): boolean {
  if (terminalStatuses.includes(lead.status)) {
    return false;
  }
  if (lead.status === "new") {
    return lead.createdAt <= now - 14 * dayMs;
  }
  if (lead.status === "ready_to_contact") {
    return (lead.lastContactedAt ?? lead.updatedAt) <= now - 7 * dayMs;
  }
  if (lead.status === "contacted") {
    return (lead.lastContactedAt ?? lead.updatedAt) <= now - 7 * dayMs;
  }
  if (lead.status === "proposal_sent") {
    const hasRecentProposalFollowUp = followUps.some(
      (followUp) =>
        followUp.leadId === lead.id &&
        followUp.step === "proposal_follow_up" &&
        (followUp.createdAt >= now - 7 * dayMs || (followUp.completedAt ?? 0) >= now - 7 * dayMs)
    );
    return !hasRecentProposalFollowUp && lead.updatedAt <= now - 7 * dayMs;
  }
  return false;
}

export function getNextBestAction(
  lead: Lead,
  latestAnalysis: LeadAnalysis | undefined,
  messages: GeneratedMessage[],
  followUps: FollowUp[],
  now = Date.now()
): SalesAction {
  if (terminalStatuses.includes(lead.status)) {
    return action("none", "No active action", `Lead is ${leadStatusLabels[lead.status]}.`, "Open lead", 99);
  }

  const openFollowUps = openLeadFollowUps(followUps, lead.id);
  const overdue = openFollowUps.find((followUp) => isOverdue(followUp.dueAt, now));
  if (overdue) {
    return action(
      "overdue_follow_up",
      "Follow-up overdue",
      `${followUpStepLabels[overdue.step]} is overdue. ${formatRelativeDueDate(overdue.dueAt, now)}.`,
      "Complete follow-up",
      1,
      { followUpId: overdue.id }
    );
  }

  const dueToday = openFollowUps.find((followUp) => isDueToday(followUp.dueAt, now));
  if (dueToday) {
    return action(
      dueToday.step === "proposal_follow_up" ? "proposal_follow_up" : "due_today_follow_up",
      dueToday.step === "proposal_follow_up" ? "Proposal follow-up" : "Follow-up today",
      `${followUpStepLabels[dueToday.step]} is due today.`,
      "Complete follow-up",
      dueToday.step === "proposal_follow_up" ? 3 : 2,
      { followUpId: dueToday.id }
    );
  }

  if (lead.status === "replied") {
    return action("reply_next_step", "Respond / next action", "Lead replied. Decide whether to send proposal or schedule the next step.", "Send proposal", 4);
  }

  if (lead.status === "proposal_sent") {
    return action("proposal_follow_up", "Proposal waiting", "Proposal is active. Follow up or close the opportunity.", "Follow up", 5);
  }

  if (isLeadStale(lead, followUps, now)) {
    return action("stale_lead", "Stale lead", "This lead has not moved recently. Contact, follow up, or close it.", "Open lead", 6);
  }

  const score = scoreForLead(lead, latestAnalysis);
  const bestMessage = getBestMessageForLead(lead, messages, latestAnalysis);
  if (score >= 50 && bestMessage.message && hasContactPath(lead)) {
    return action(
      "copy_send_message",
      "Copy and send message",
      "A draft exists but has not been marked sent.",
      "Copy + mark sent",
      8,
      { messageId: bestMessage.message.id }
    );
  }

  if (!hasContactPath(lead)) {
    return action("research_contact", "Needs research", "No contact path yet. Add email, phone, website, or social URL.", "Open lead", 9);
  }

  if (activeContactStatuses.includes(lead.status) && !latestAnalysis) {
    return action("analyze_lead", "Analyze lead", "No analysis yet. Get score, offer, and recommended next step.", "Analyze", 7);
  }

  if (score >= 50 && !bestMessage.message) {
    return action("generate_message", "Generate message", "Lead looks contactable, but no draft exists yet.", "Generate message", 10);
  }

  if (score >= 50 && activeContactStatuses.includes(lead.status)) {
    return action("ready_to_contact", "Ready to contact", "Score is good and contact path exists.", "Mark contacted", 11);
  }

  if (score < 40) {
    return action("low_score_review", "Low-score review", "This lead may be too weak for current outreach focus.", "Mark lost", 12);
  }

  return action("none", "Open lead", "No urgent action. Review details when time allows.", "Open lead", 50);
}

export function getLeadBadges(
  lead: Lead,
  latestAnalysis: LeadAnalysis | undefined,
  messages: GeneratedMessage[],
  followUps: FollowUp[],
  now = Date.now()
): LeadBadge[] {
  const badges: LeadBadge[] = [];
  const score = scoreForLead(lead, latestAnalysis);
  const openFollowUps = openLeadFollowUps(followUps, lead.id);

  if (score >= 80) badges.push({ label: "High score", tone: "red" });
  if (needsResearch(lead, latestAnalysis)) badges.push({ label: "Needs research", tone: "amber" });
  if (score >= 50 && hasContactPath(lead) && activeContactStatuses.includes(lead.status)) {
    badges.push({ label: "Ready to contact", tone: "green" });
  }
  if (!hasContactPath(lead)) badges.push({ label: "No contact path", tone: "amber" });
  if (getBestMessageForLead(lead, messages, latestAnalysis).message) badges.push({ label: "Message ready", tone: "blue" });
  if (openFollowUps.some((followUp) => followUp.dueAt <= endOfUtcDay(now))) badges.push({ label: "Follow-up due", tone: "blue" });
  if (openFollowUps.some((followUp) => isOverdue(followUp.dueAt, now))) badges.push({ label: "Overdue", tone: "red" });
  if (lead.status === "proposal_sent") badges.push({ label: "Proposal waiting", tone: "amber" });
  if (isLeadStale(lead, followUps, now)) badges.push({ label: "Stale", tone: "zinc" });
  if (lead.status === "do_not_contact" || lead.doNotContact) badges.push({ label: "Do not contact", tone: "zinc" });

  return badges;
}

export function getTodayActionQueue({
  leads,
  analyses,
  messages,
  followUps,
  now = Date.now(),
  limit = 50
}: {
  leads: Lead[];
  analyses: LeadAnalysis[];
  messages: GeneratedMessage[];
  followUps: FollowUp[];
  now?: number;
  limit?: number;
}): TodayActionQueueItem[] {
  const items: TodayActionQueueItem[] = [];

  for (const followUp of followUps.filter((item) => item.status === "open")) {
    const lead = leads.find((item) => item.id === followUp.leadId);
    if (!lead || terminalStatuses.includes(lead.status)) continue;
    if (!isOverdue(followUp.dueAt, now) && !isDueToday(followUp.dueAt, now)) continue;
    const analysis = analyses.find((item) => item.leadId === lead.id);
    const queueAction = getNextBestAction(lead, analysis, messages, [followUp], now);
    items.push({
      id: `followup:${followUp.id}`,
      lead,
      analysis,
      action: queueAction,
      followUp,
      message: getBestMessageForLead(lead, messages, analysis).message,
      reason: isOverdue(followUp.dueAt, now) ? "Follow-up kasni." : "Follow-up je danas."
    });
  }

  for (const lead of leads) {
    if (terminalStatuses.includes(lead.status)) continue;
    const analysis = analyses.find((item) => item.leadId === lead.id);
    const leadMessages = messages.filter((message) => message.leadId === lead.id);
    const bestMessage = getBestMessageForLead(lead, leadMessages, analysis);
    const queueAction = getNextBestAction(lead, analysis, leadMessages, [], now);
    if (queueAction.actionType === "none" || queueAction.actionType === "due_today_follow_up") continue;
    if (queueAction.actionType === "analyze_lead" && scoreForLead(lead, analysis) < 50) continue;
    items.push({
      id: `lead:${lead.id}:${queueAction.actionType}`,
      lead,
      analysis,
      action: queueAction,
      message: bestMessage.message,
      reason: buildActionReason(lead, analysis, queueAction, bestMessage.message)
    });
  }

  return items
    .sort((left, right) => left.action.priorityRank - right.action.priorityRank || scoreForLead(right.lead, right.analysis) - scoreForLead(left.lead, left.analysis))
    .slice(0, limit);
}

export function buildActionReason(
  lead: Lead,
  analysis: LeadAnalysis | undefined,
  salesAction: SalesAction,
  message?: GeneratedMessage | null
): string {
  const score = scoreForLead(lead, analysis);
  if (salesAction.actionType === "copy_send_message") {
    return message
      ? "Poruka je generirana, ali nije oznacena kao poslana."
      : "Lead treba poruku prije slanja.";
  }
  if (salesAction.actionType === "research_contact") {
    return "Nema kontakt podatke - treba istraziti.";
  }
  if (salesAction.actionType === "ready_to_contact") {
    return `Score ${score}, ima kontakt i predlozenu ponudu.`;
  }
  if (salesAction.actionType === "reply_next_step") {
    return "Lead je odgovorio. Vrijeme je za sljedeći korak.";
  }
  if (salesAction.actionType === "proposal_follow_up") {
    return "Ponuda ceka odgovor.";
  }
  if (salesAction.actionType === "stale_lead") {
    return "Lead stoji predugo bez pomaka.";
  }
  return salesAction.description;
}

export function priorityWeight(priority: LeadPriority): number {
  if (priority === "high") return 3;
  if (priority === "medium") return 2;
  return 1;
}
