import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";
import { messageChannelValidator, messageRiskLevelValidator, messageTypeValidator } from "./validators";

const dayMs = 24 * 60 * 60 * 1000;
const contactedOrLater = new Set(["contacted", "replied", "proposal_sent", "won", "lost", "do_not_contact"]);

export const listMessagesForLead = queryGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query("messages").withIndex("by_leadId", (q) => q.eq("leadId", args.leadId)).collect();
    return rows.sort((left, right) => right.createdAt - left.createdAt);
  }
});

export const saveGeneratedMessages = mutationGeneric({
  args: {
    leadId: v.id("leads"),
    messages: v.array(
      v.object({
        type: messageTypeValidator,
        channel: v.optional(messageChannelValidator),
        subject: v.optional(v.string()),
        body: v.string(),
        whyThisMessage: v.optional(v.string()),
        riskLevel: v.optional(messageRiskLevelValidator),
        isFallback: v.optional(v.boolean()),
        validationWarnings: v.optional(v.array(v.string()))
      })
    )
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const ids = [];
    for (const message of args.messages) {
      ids.push(
        await ctx.db.insert("messages", {
          leadId: args.leadId,
          type: message.type,
          channel: message.channel,
          subject: message.subject,
          body: message.body,
          whyThisMessage: message.whyThisMessage,
          riskLevel: message.riskLevel,
          isFallback: message.isFallback,
          validationWarnings: message.validationWarnings,
          status: "draft",
          createdAt: now
        })
      );
    }
    const isFallback = args.messages.some((message) => message.isFallback);
    await ctx.db.insert("activities", {
      leadId: args.leadId,
      type: isFallback ? "fallback_message_generated" : "message_generated",
      description: isFallback
        ? `${ids.length} fallback outreach templates generated.`
        : `${ids.length} outreach messages generated in Croatian.`,
      createdAt: now
    });
    return ids;
  }
});

export const markMessageCopied = mutationGeneric({
  args: { messageId: v.id("messages") },
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.messageId);
    if (!message) throw new Error("Message not found.");
    const now = Date.now();
    await ctx.db.patch(args.messageId, { status: "copied", copiedAt: now });
    await ctx.db.insert("activities", {
      leadId: message.leadId,
      type: "message_copied",
      description: `Message copied: ${message.type}.`,
      createdAt: now
    });
  }
});

export const markMessageSentManually = mutationGeneric({
  args: { messageId: v.id("messages") },
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.messageId);
    if (!message) throw new Error("Message not found.");
    const now = Date.now();
    await ctx.db.patch(args.messageId, { status: "sent_manually", sentManuallyAt: now });

    const lead = await ctx.db.get(message.leadId);
    if (lead && !contactedOrLater.has(lead.status)) {
      const dueAt = lead.nextFollowUpAt ?? now + 3 * dayMs;
      await ctx.db.patch(message.leadId, {
        status: "contacted",
        lastContactedAt: now,
        nextFollowUpAt: dueAt,
        updatedAt: now
      });
      const openFollowUps = await ctx.db
        .query("followUps")
        .withIndex("by_leadId", (q) => q.eq("leadId", message.leadId))
        .collect();
      if (!openFollowUps.some((followUp) => followUp.status === "open")) {
        await ctx.db.insert("followUps", {
          leadId: message.leadId,
          dueAt,
          status: "open",
          step: "first_follow_up",
          notes: "First follow-up after initial contact",
          createdAt: now
        });
      }
      await ctx.db.insert("activities", {
        leadId: message.leadId,
        type: "status_changed",
        description: "Lead marked as contacted. First follow-up scheduled in 3 days.",
        createdAt: now
      });
    }

    await ctx.db.insert("activities", {
      leadId: message.leadId,
      type: "message_sent",
      description: `Message marked sent manually: ${message.type}.`,
      createdAt: now
    });
  }
});
