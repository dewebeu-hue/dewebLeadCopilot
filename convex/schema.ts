import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  followUpStatusValidator,
  followUpStepValidator,
  leadPriorityValidator,
  leadStatusValidator,
  messageStatusValidator,
  messageChannelValidator,
  messageRiskLevelValidator,
  messageTypeValidator
} from "./validators";

export default defineSchema({
  leads: defineTable({
    companyName: v.string(),
    industry: v.optional(v.string()),
    city: v.optional(v.string()),
    website: v.optional(v.string()),
    facebookUrl: v.optional(v.string()),
    instagramUrl: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    publicEmail: v.optional(v.string()),
    publicPhone: v.optional(v.string()),
    source: v.string(),
    sourceUrl: v.optional(v.string()),
    status: leadStatusValidator,
    priority: leadPriorityValidator,
    leadScore: v.optional(v.number()),
    observedProblem: v.optional(v.string()),
    suggestedOffer: v.optional(v.string()),
    estimatedValue: v.optional(v.number()),
    lastContactedAt: v.optional(v.number()),
    nextFollowUpAt: v.optional(v.number()),
    notes: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_status", ["status"])
    .index("by_priority", ["priority"])
    .index("by_industry", ["industry"])
    .index("by_leadScore", ["leadScore"])
    .index("by_nextFollowUpAt", ["nextFollowUpAt"]),
  analyses: defineTable({
    leadId: v.id("leads"),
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
    ),
    createdAt: v.number()
  }).index("by_leadId", ["leadId"]),
  messages: defineTable({
    leadId: v.id("leads"),
    type: messageTypeValidator,
    channel: v.optional(messageChannelValidator),
    subject: v.optional(v.string()),
    body: v.string(),
    whyThisMessage: v.optional(v.string()),
    riskLevel: v.optional(messageRiskLevelValidator),
    isFallback: v.optional(v.boolean()),
    validationWarnings: v.optional(v.array(v.string())),
    status: messageStatusValidator,
    createdAt: v.number(),
    copiedAt: v.optional(v.number()),
    sentManuallyAt: v.optional(v.number())
  })
    .index("by_leadId", ["leadId"])
    .index("by_status", ["status"]),
  activities: defineTable({
    leadId: v.id("leads"),
    type: v.string(),
    description: v.string(),
    createdAt: v.number()
  })
    .index("by_leadId", ["leadId"])
    .index("by_createdAt", ["createdAt"]),
  followUps: defineTable({
    leadId: v.id("leads"),
    dueAt: v.number(),
    status: followUpStatusValidator,
    step: followUpStepValidator,
    notes: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
    cancelledAt: v.optional(v.number())
  })
    .index("by_leadId", ["leadId"])
    .index("by_dueAt", ["dueAt"])
    .index("by_status", ["status"])
    .index("by_status_dueAt", ["status", "dueAt"]),
  importBatches: defineTable({
    source: v.string(),
    totalRows: v.number(),
    importedRows: v.number(),
    duplicateRows: v.number(),
    errorRows: v.number(),
    createdAt: v.number()
  }).index("by_createdAt", ["createdAt"]),
  settings: defineTable({
    key: v.string(),
    value: v.any(),
    updatedAt: v.number()
  }).index("by_key", ["key"])
});
