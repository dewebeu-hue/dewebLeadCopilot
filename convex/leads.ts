import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { leadPatchValidator, leadPriorityValidator, leadStatusValidator } from "./validators";

const dayMs = 24 * 60 * 60 * 1000;
const terminalStatuses = ["won", "lost", "do_not_contact"] as const;
const leadStatusLabels = {
  new: "New",
  research: "Research",
  ready_to_contact: "Ready",
  contacted: "Contacted",
  replied: "Replied",
  proposal_sent: "Proposal",
  won: "Won",
  lost: "Lost",
  do_not_contact: "Do not contact"
} as const;
type MutationCtx = { db: any };
type FollowUpDoc = { _id: string; status: string; step: string; dueAt: number };

function priorityForScore(score: number) {
  if (score >= 80) return "high";
  if (score >= 50) return "medium";
  return "low";
}

async function getLeadFollowUps(ctx: MutationCtx, leadId: string): Promise<FollowUpDoc[]> {
  return await ctx.db.query("followUps").withIndex("by_leadId", (q: any) => q.eq("leadId", leadId)).collect();
}

async function getEarliestOpenDue(
  ctx: MutationCtx,
  leadId: string,
  step?: string
) {
  const followUps = await getLeadFollowUps(ctx, leadId);
  const open = followUps
    .filter((followUp: FollowUpDoc) => followUp.status === "open" && (!step || followUp.step === step))
    .sort((left: FollowUpDoc, right: FollowUpDoc) => left.dueAt - right.dueAt);
  return open[0]?.dueAt;
}

async function hasOpenFollowUp(
  ctx: MutationCtx,
  leadId: string,
  step?: string
) {
  const dueAt = await getEarliestOpenDue(ctx, leadId, step);
  return typeof dueAt === "number";
}

async function cancelOpenFollowUps(
  ctx: MutationCtx,
  leadId: string,
  now: number
) {
  const followUps = await getLeadFollowUps(ctx, leadId);
  let cancelledCount = 0;
  for (const followUp of followUps) {
    if (followUp.status === "open") {
      await ctx.db.patch(followUp._id, { status: "cancelled", cancelledAt: now });
      cancelledCount += 1;
    }
  }
  return cancelledCount;
}

async function applyStatusTransition(
  ctx: MutationCtx,
  leadId: string,
  status: keyof typeof leadStatusLabels,
  now: number
) {
  const lead = await ctx.db.get(leadId);
  if (!lead) throw new Error("Lead not found.");

  if (status === "contacted") {
    const existingDueAt = (await getEarliestOpenDue(ctx, leadId)) ?? lead.nextFollowUpAt;
    const dueAt = existingDueAt ?? now + 3 * dayMs;
    await ctx.db.patch(leadId, {
      status,
      lastContactedAt: now,
      nextFollowUpAt: dueAt,
      updatedAt: now
    });
    if (!(await hasOpenFollowUp(ctx, leadId))) {
      await ctx.db.insert("followUps", {
        leadId,
        dueAt,
        status: "open",
        step: "first_follow_up",
        notes: "First follow-up after initial contact",
        createdAt: now
      });
    }
    await ctx.db.insert("activities", {
      leadId,
      type: "status_changed",
      description: "Lead marked as contacted. First follow-up scheduled in 3 days.",
      createdAt: now
    });
    return;
  }

  if (status === "proposal_sent") {
    const existingDueAt = await getEarliestOpenDue(ctx, leadId, "proposal_follow_up");
    const dueAt = existingDueAt ?? now + 3 * dayMs;
    await ctx.db.patch(leadId, { status, nextFollowUpAt: dueAt, updatedAt: now });
    if (!(await hasOpenFollowUp(ctx, leadId, "proposal_follow_up"))) {
      await ctx.db.insert("followUps", {
        leadId,
        dueAt,
        status: "open",
        step: "proposal_follow_up",
        notes: "Follow up on proposal",
        createdAt: now
      });
    }
    await ctx.db.insert("activities", {
      leadId,
      type: "status_changed",
      description: "Proposal sent. Proposal follow-up scheduled in 3 days.",
      createdAt: now
    });
    return;
  }

  if ((terminalStatuses as readonly string[]).includes(status)) {
    const cancelledCount = await cancelOpenFollowUps(ctx, leadId, now);
    await ctx.db.patch(leadId, { status, nextFollowUpAt: undefined, updatedAt: now });
    await ctx.db.insert("activities", {
      leadId,
      type: "status_changed",
      description:
        cancelledCount > 0
          ? `Lead marked as ${leadStatusLabels[status]}. Open follow-ups cancelled.`
          : `Lead marked as ${leadStatusLabels[status]}.`,
      createdAt: now
    });
    return;
  }

  await ctx.db.patch(leadId, { status, updatedAt: now });
  await ctx.db.insert("activities", {
    leadId,
    type: "status_changed",
    description:
      status === "replied"
        ? "Lead marked as replied. Review the conversation and choose the next step."
        : `Status changed to ${leadStatusLabels[status]}.`,
    createdAt: now
  });
}

export const createLead = mutationGeneric({
  args: {
    companyName: v.string(),
    industry: v.optional(v.string()),
    city: v.optional(v.string()),
    website: v.optional(v.string()),
    facebookUrl: v.optional(v.string()),
    instagramUrl: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    publicEmail: v.optional(v.string()),
    publicPhone: v.optional(v.string()),
    source: v.optional(v.string()),
    sourceUrl: v.optional(v.string()),
    notes: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const companyName = args.companyName.trim();
    if (!companyName) {
      throw new Error("companyName is required.");
    }
    const now = Date.now();
    const leadId = await ctx.db.insert("leads", {
      companyName,
      industry: args.industry,
      city: args.city,
      website: args.website,
      facebookUrl: args.facebookUrl,
      instagramUrl: args.instagramUrl,
      linkedinUrl: args.linkedinUrl,
      publicEmail: args.publicEmail,
      publicPhone: args.publicPhone,
      source: args.source ?? "Manual",
      sourceUrl: args.sourceUrl,
      status: "new",
      priority: "medium",
      notes: args.notes,
      createdAt: now,
      updatedAt: now
    });
    await ctx.db.insert("activities", {
      leadId,
      type: "created",
      description: "Lead created.",
      createdAt: now
    });
    return leadId;
  }
});

export const updateLead = mutationGeneric({
  args: {
    leadId: v.id("leads"),
    patch: leadPatchValidator
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.leadId, { ...args.patch, updatedAt: Date.now() });
  }
});

export const getLead = queryGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.leadId);
  }
});

export const listLeads = queryGeneric({
  args: {
    status: v.optional(leadStatusValidator),
    priority: v.optional(leadPriorityValidator),
    industry: v.optional(v.string()),
    limit: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 100;
    if (args.status) {
      return await ctx.db.query("leads").withIndex("by_status", (q) => q.eq("status", args.status)).take(limit);
    }
    if (args.priority) {
      return await ctx.db.query("leads").withIndex("by_priority", (q) => q.eq("priority", args.priority)).take(limit);
    }
    if (args.industry) {
      return await ctx.db.query("leads").withIndex("by_industry", (q) => q.eq("industry", args.industry)).take(limit);
    }
    return await ctx.db.query("leads").withIndex("by_leadScore").order("desc").take(limit);
  }
});

export const deleteLead = mutationGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const analyses = await ctx.db.query("analyses").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    const messages = await ctx.db.query("messages").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    const activities = await ctx.db.query("activities").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    const followUps = await ctx.db.query("followUps").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    for (const doc of [...analyses, ...messages, ...activities, ...followUps]) {
      await ctx.db.delete(doc._id);
    }
    await ctx.db.delete(args.leadId);
  }
});

export const updateLeadStatus = mutationGeneric({
  args: { leadId: v.id("leads"), status: leadStatusValidator },
  handler: async (ctx, args) => {
    const now = Date.now();
    await applyStatusTransition(ctx, args.leadId, args.status, now);
  }
});

export const markLeadContacted = mutationGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const now = Date.now();
    await applyStatusTransition(ctx, args.leadId, "contacted", now);
  }
});

export const addLeadNote = mutationGeneric({
  args: { leadId: v.id("leads"), notes: v.string() },
  handler: async (ctx, args) => {
    const now = Date.now();
    await ctx.db.patch(args.leadId, { notes: args.notes, updatedAt: now });
    await ctx.db.insert("activities", {
      leadId: args.leadId,
      type: "note",
      description: "Notes updated.",
      createdAt: now
    });
  }
});

export const applyAnalysisToLead = mutationGeneric({
  args: {
    leadId: v.id("leads"),
    leadScore: v.number(),
    observedProblem: v.string(),
    suggestedOffer: v.string()
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.leadId, {
      leadScore: args.leadScore,
      observedProblem: args.observedProblem,
      suggestedOffer: args.suggestedOffer,
      priority: priorityForScore(args.leadScore),
      updatedAt: Date.now()
    });
  }
});
