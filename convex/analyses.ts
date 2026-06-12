import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";

const analysisArgs = {
  leadScore: v.number(),
  fit: v.string(),
  mainProblem: v.string(),
  whyNow: v.string(),
  suggestedOffer: v.string(),
  offerPriceRange: v.string(),
  bestChannel: v.string(),
  openingAngle: v.string(),
  risks: v.array(v.string()),
  nextStep: v.string(),
  dataConfidence: v.optional(v.number()),
  scoreBreakdown: v.optional(
    v.object({
      businessFit: v.number(),
      visibleNeed: v.number(),
      reachability: v.number(),
      dealPotential: v.number(),
      timing: v.number()
    })
  ),
  missingInfo: v.optional(v.array(v.string())),
  personalizationHooks: v.optional(v.array(v.string())),
  recommendedFirstAction: v.optional(v.string()),
  badFitReason: v.optional(v.string()),
  suggestedPackage: v.optional(
    v.object({
      name: v.string(),
      description: v.string(),
      estimatedPriceRange: v.string(),
      deliveryEstimate: v.string()
    })
  )
};

function priorityForScore(score: number) {
  if (score >= 80) return "high";
  if (score >= 50) return "medium";
  return "low";
}

export const getLatestAnalysisForLead = queryGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query("analyses").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    return rows.sort((left, right) => right.createdAt - left.createdAt)[0] ?? null;
  }
});

export const listAnalysesForLead = queryGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query("analyses").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    return rows.sort((left, right) => right.createdAt - left.createdAt);
  }
});

export const saveAnalysisForLead = mutationGeneric({
  args: { leadId: v.id("leads"), ...analysisArgs },
  handler: async (ctx, args) => {
    const now = Date.now();
    const lead = await ctx.db.get(args.leadId);
    if (!lead) throw new Error("Lead not found.");
    const nextStatus =
      lead.status === "new" || lead.status === "research"
        ? (args.dataConfidence ?? 100) < 50
          ? "research"
          : args.leadScore >= 50
            ? "ready_to_contact"
            : lead.status
        : lead.status;
    const analysisId = await ctx.db.insert("analyses", {
      leadId: args.leadId,
      leadScore: args.leadScore,
      fit: args.fit,
      mainProblem: args.mainProblem,
      whyNow: args.whyNow,
      suggestedOffer: args.suggestedOffer,
      offerPriceRange: args.offerPriceRange,
      bestChannel: args.bestChannel,
      openingAngle: args.openingAngle,
      risks: args.risks,
      nextStep: args.nextStep,
      dataConfidence: args.dataConfidence,
      scoreBreakdown: args.scoreBreakdown,
      missingInfo: args.missingInfo,
      personalizationHooks: args.personalizationHooks,
      recommendedFirstAction: args.recommendedFirstAction,
      badFitReason: args.badFitReason,
      suggestedPackage: args.suggestedPackage,
      createdAt: now
    });
    await ctx.db.patch(args.leadId, {
      leadScore: args.leadScore,
      observedProblem: args.mainProblem,
      suggestedOffer: args.suggestedOffer,
      priority: priorityForScore(args.leadScore),
      status: nextStatus,
      updatedAt: now
    });
    await ctx.db.insert("activities", {
      leadId: args.leadId,
      type: "analysis_created",
      description: `AI analysis generated. Score: ${args.leadScore}, fit: ${args.fit}.`,
      createdAt: now
    });
    if (nextStatus !== lead.status) {
      await ctx.db.insert("activities", {
        leadId: args.leadId,
        type: "status_changed",
        description: nextStatus === "research" ? "Lead marked as needs research." : `Lead marked as ${nextStatus}.`,
        createdAt: now
      });
    }
    return analysisId;
  }
});
