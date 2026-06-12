import { v } from "convex/values";

export const leadStatusValidator = v.union(
  v.literal("new"),
  v.literal("research"),
  v.literal("ready_to_contact"),
  v.literal("contacted"),
  v.literal("replied"),
  v.literal("proposal_sent"),
  v.literal("won"),
  v.literal("lost"),
  v.literal("do_not_contact")
);

export const leadPriorityValidator = v.union(v.literal("low"), v.literal("medium"), v.literal("high"));

export const messageTypeValidator = v.union(
  v.literal("soft_intro"),
  v.literal("direct_offer"),
  v.literal("follow_up"),
  v.literal("phone_script"),
  v.literal("facebook_message")
);
export const messageChannelValidator = v.union(
  v.literal("email"),
  v.literal("phone"),
  v.literal("whatsapp"),
  v.literal("facebook"),
  v.literal("linkedin")
);
export const messageStatusValidator = v.union(v.literal("draft"), v.literal("copied"), v.literal("sent_manually"));
export const messageRiskLevelValidator = v.union(v.literal("low"), v.literal("medium"), v.literal("high"));
export const followUpStatusValidator = v.union(v.literal("open"), v.literal("completed"), v.literal("cancelled"));
export const followUpStepValidator = v.union(
  v.literal("first_follow_up"),
  v.literal("second_follow_up"),
  v.literal("proposal_follow_up"),
  v.literal("custom_follow_up"),
  v.literal("no_response_review"),
  v.literal("manual")
);

export const leadPatchValidator = v.object({
  companyName: v.optional(v.string()),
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
  status: v.optional(leadStatusValidator),
  priority: v.optional(leadPriorityValidator),
  leadScore: v.optional(v.number()),
  observedProblem: v.optional(v.string()),
  suggestedOffer: v.optional(v.string()),
  estimatedValue: v.optional(v.number()),
  lastContactedAt: v.optional(v.number()),
  nextFollowUpAt: v.optional(v.number()),
  notes: v.optional(v.string())
});
