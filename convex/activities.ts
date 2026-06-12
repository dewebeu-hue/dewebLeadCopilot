import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";

export const listActivitiesForLead = queryGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    return await ctx.db.query("activities").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
  }
});

export const createActivity = mutationGeneric({
  args: {
    leadId: v.id("leads"),
    type: v.string(),
    description: v.string()
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("activities", {
      leadId: args.leadId,
      type: args.type,
      description: args.description,
      createdAt: Date.now()
    });
  }
});
