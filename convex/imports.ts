import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";

const importRowValidator = v.object({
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
});

function normalizeText(value?: string) {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeUrl(value?: string) {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "");
}

function leadKeys(lead: { companyName?: string; city?: string; website?: string; publicEmail?: string; sourceUrl?: string }) {
  const keys: string[] = [];
  const email = normalizeText(lead.publicEmail);
  const website = normalizeUrl(lead.website);
  const sourceUrl = normalizeUrl(lead.sourceUrl);
  const company = normalizeText(lead.companyName);
  const city = normalizeText(lead.city);

  if (email) keys.push(`email:${email}`);
  if (website) keys.push(`website:${website}`);
  if (sourceUrl) keys.push(`source:${sourceUrl}`);
  if (company) keys.push(`company:${company}:${city}`);

  return keys;
}

export const importLeadsFromRows = mutationGeneric({
  args: {
    rows: v.array(importRowValidator),
    source: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db.query("leads").collect();
    const existingKeys = new Set(existing.flatMap(leadKeys));
    const seenKeys = new Set<string>();
    let importedRows = 0;
    let duplicateRows = 0;
    let errorRows = 0;

    for (const row of args.rows) {
      const companyName = row.companyName.trim();
      if (!companyName) {
        errorRows += 1;
        continue;
      }

      const keys = leadKeys(row);
      const duplicate = keys.some((key) => existingKeys.has(key) || seenKeys.has(key));
      if (duplicate) {
        duplicateRows += 1;
        continue;
      }

      const leadId = await ctx.db.insert("leads", {
        companyName,
        industry: row.industry,
        city: row.city,
        website: row.website,
        facebookUrl: row.facebookUrl,
        instagramUrl: row.instagramUrl,
        linkedinUrl: row.linkedinUrl,
        publicEmail: row.publicEmail,
        publicPhone: row.publicPhone,
        source: row.source ?? args.source ?? "CSV import",
        sourceUrl: row.sourceUrl,
        status: "new",
        priority: "medium",
        notes: row.notes,
        createdAt: now,
        updatedAt: now
      });
      await ctx.db.insert("activities", {
        leadId,
        type: "created",
        description: "Lead imported from CSV.",
        createdAt: now
      });
      keys.forEach((key) => {
        existingKeys.add(key);
        seenKeys.add(key);
      });
      importedRows += 1;
    }

    const batchId = await ctx.db.insert("importBatches", {
      source: args.source ?? "CSV import",
      totalRows: args.rows.length,
      importedRows,
      duplicateRows,
      errorRows,
      createdAt: now
    });

    return { batchId, totalRows: args.rows.length, importedRows, duplicateRows, errorRows };
  }
});

export const listImportBatches = queryGeneric({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("importBatches")
      .withIndex("by_createdAt")
      .order("desc")
      .take(args.limit ?? 20);
  }
});
