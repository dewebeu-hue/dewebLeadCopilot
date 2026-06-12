import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { followUpStatusValidator, followUpStepValidator } from "./validators";

const dayMs = 24 * 60 * 60 * 1000;
type DbCtx = { db: any };
type FollowUpDoc = {
  _id: string;
  leadId: string;
  dueAt: number;
  status: string;
  step: string;
  notes?: string;
};

function startOfUtcDay(timestamp: number) {
  const date = new Date(timestamp);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

async function enrichWithLead(ctx: DbCtx, rows: FollowUpDoc[]) {
  return await Promise.all(
    rows.map(async (followUp) => {
      const lead = await ctx.db.get(followUp.leadId);
      return {
        ...followUp,
        lead
      };
    })
  );
}

async function getNextOpenDue(ctx: DbCtx, leadId: string) {
  const rows: FollowUpDoc[] = await ctx.db.query("followUps").withIndex("by_leadId", (q: any) => q.eq("leadId", leadId)).collect();
  const open = rows
    .filter((followUp: FollowUpDoc) => followUp.status === "open")
    .sort((left: FollowUpDoc, right: FollowUpDoc) => left.dueAt - right.dueAt);
  return open[0]?.dueAt;
}

async function updateLeadNextFollowUp(ctx: DbCtx, leadId: string, now: number) {
  await ctx.db.patch(leadId, {
    nextFollowUpAt: await getNextOpenDue(ctx, leadId),
    updatedAt: now
  });
}

async function listOpenFollowUps(ctx: DbCtx): Promise<FollowUpDoc[]> {
  return await ctx.db.query("followUps").withIndex("by_status", (q: any) => q.eq("status", "open")).collect();
}

function assertValidDueAt(dueAt: number) {
  if (!Number.isFinite(dueAt) || dueAt <= 0) {
    throw new Error("Choose a valid follow-up date.");
  }
}

function assertOpenFollowUp(followUp: FollowUpDoc, action: string) {
  if (followUp.status !== "open") {
    throw new Error(`Only open follow-ups can be ${action}.`);
  }
}

export const listDueFollowUps = queryGeneric({
  args: { now: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    const rows = (await listOpenFollowUps(ctx))
      .filter((followUp) => followUp.dueAt <= now)
      .sort((left, right) => left.dueAt - right.dueAt)
      .slice(0, args.limit ?? 100);
    return await enrichWithLead(ctx, rows);
  }
});

export const listOverdueFollowUps = queryGeneric({
  args: { now: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    const today = startOfUtcDay(now);
    const rows = (await listOpenFollowUps(ctx))
      .filter((followUp) => followUp.dueAt < today)
      .sort((left, right) => left.dueAt - right.dueAt)
      .slice(0, args.limit ?? 100);
    return await enrichWithLead(ctx, rows);
  }
});

export const listTodayFollowUps = queryGeneric({
  args: { now: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = args.now ?? Date.now();
    const today = startOfUtcDay(now);
    const tomorrow = today + dayMs;
    const rows = (await listOpenFollowUps(ctx))
      .filter((followUp) => followUp.dueAt >= today && followUp.dueAt < tomorrow)
      .sort((left, right) => left.dueAt - right.dueAt)
      .slice(0, args.limit ?? 100);
    return await enrichWithLead(ctx, rows);
  }
});

export const listUpcomingFollowUps = queryGeneric({
  args: { after: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const after = args.after ?? Date.now();
    const rows = (await listOpenFollowUps(ctx))
      .filter((followUp) => followUp.dueAt > after)
      .sort((left, right) => left.dueAt - right.dueAt)
      .slice(0, args.limit ?? 100);
    return await enrichWithLead(ctx, rows);
  }
});

export const listFollowUpsForLead = queryGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query("followUps").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    return rows.sort((left, right) => left.dueAt - right.dueAt);
  }
});

export const createFollowUp = mutationGeneric({
  args: {
    leadId: v.id("leads"),
    dueAt: v.number(),
    step: v.optional(followUpStepValidator),
    status: v.optional(followUpStatusValidator),
    notes: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    assertValidDueAt(args.dueAt);
    const now = Date.now();
    const followUpId = await ctx.db.insert("followUps", {
      leadId: args.leadId,
      dueAt: args.dueAt,
      status: args.status ?? "open",
      step: args.step ?? "custom_follow_up",
      notes: args.notes,
      createdAt: now
    });
    await updateLeadNextFollowUp(ctx, args.leadId, now);
    await ctx.db.insert("activities", {
      leadId: args.leadId,
      type: "follow_up_created",
      description: `Follow-up scheduled for ${new Date(args.dueAt).toLocaleDateString()}.`,
      createdAt: now
    });
    return followUpId;
  }
});

export const rescheduleFollowUp = mutationGeneric({
  args: {
    followUpId: v.id("followUps"),
    dueAt: v.number(),
    notes: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    assertValidDueAt(args.dueAt);
    const followUp = await ctx.db.get(args.followUpId);
    if (!followUp) throw new Error("Follow-up not found.");
    assertOpenFollowUp(followUp, "rescheduled");
    const now = Date.now();
    await ctx.db.patch(args.followUpId, {
      dueAt: args.dueAt,
      notes: args.notes?.trim() || followUp.notes
    });
    await updateLeadNextFollowUp(ctx, followUp.leadId, now);
    await ctx.db.insert("activities", {
      leadId: followUp.leadId,
      type: "follow_up_rescheduled",
      description: `Follow-up rescheduled to ${new Date(args.dueAt).toLocaleDateString()}.`,
      createdAt: now
    });
  }
});

export const cancelFollowUp = mutationGeneric({
  args: { followUpId: v.id("followUps") },
  handler: async (ctx, args) => {
    const followUp = await ctx.db.get(args.followUpId);
    if (!followUp) throw new Error("Follow-up not found.");
    assertOpenFollowUp(followUp, "cancelled");
    const now = Date.now();
    await ctx.db.patch(args.followUpId, { status: "cancelled", cancelledAt: now });
    await updateLeadNextFollowUp(ctx, followUp.leadId, now);
    await ctx.db.insert("activities", {
      leadId: followUp.leadId,
      type: "follow_up_cancelled",
      description: `${followUp.notes ?? "Follow-up"} cancelled.`,
      createdAt: now
    });
  }
});

export const cancelOpenFollowUpsForLead = mutationGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const now = Date.now();
    const rows = await ctx.db.query("followUps").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    for (const followUp of rows) {
      if (followUp.status === "open") {
        await ctx.db.patch(followUp._id, { status: "cancelled", cancelledAt: now });
      }
    }
    await updateLeadNextFollowUp(ctx, args.leadId, now);
    await ctx.db.insert("activities", {
      leadId: args.leadId,
      type: "follow_up_cancelled",
      description: "Open follow-ups cancelled.",
      createdAt: now
    });
  }
});

export const completeFollowUp = mutationGeneric({
  args: { followUpId: v.id("followUps") },
  handler: async (ctx, args) => {
    const followUp = await ctx.db.get(args.followUpId);
    if (!followUp) throw new Error("Follow-up not found.");
    assertOpenFollowUp(followUp, "completed");
    const now = Date.now();
    await ctx.db.patch(args.followUpId, { status: "completed", completedAt: now, cancelledAt: undefined });

    let nextDueAt: number | undefined;
    let nextStep: "second_follow_up" | "no_response_review" | undefined;
    if (followUp.step === "first_follow_up") {
      nextStep = "second_follow_up";
    }
    if (followUp.step === "second_follow_up") {
      nextStep = "no_response_review";
    }

    if (nextStep) {
      nextDueAt = now + 7 * dayMs;
      await ctx.db.insert("followUps", {
        leadId: followUp.leadId,
        dueAt: nextDueAt,
        status: "open",
        step: nextStep,
        notes: nextStep === "second_follow_up" ? "Second follow-up" : "Review lead after no response",
        createdAt: now
      });
    }

    await updateLeadNextFollowUp(ctx, followUp.leadId, now);
    await ctx.db.insert("activities", {
      leadId: followUp.leadId,
      type: "follow_up_done",
      description: `${followUp.notes ?? "Follow-up"} marked completed.`,
      createdAt: now
    });
    return { nextDueAt };
  }
});
