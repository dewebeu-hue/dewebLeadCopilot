import { mutationGeneric, queryGeneric } from "convex/server";
import type { GenericDataModel, GenericMutationCtx, GenericQueryCtx } from "convex/server";
import { v } from "convex/values";

const settingsKey = "icp";

type ICPSettings = {
  founderName: string;
  companyName: string;
  companyDescription: string;
  targetIndustries: string[];
  targetCities: string[];
  preferredOffers: string[];
  blockedIndustries: string[];
  defaultTone: string;
  defaultLanguage: "hr" | "en";
  minEstimatedDealValue: number;
  maxEstimatedDealValue: number;
  includeOptOutLine: boolean;
};

const defaultSettings: ICPSettings = {
  founderName: "Dinko",
  companyName: "deweb",
  companyDescription:
    "mali digitalni studio koji izrađuje jednostavne web stranice, landing stranice, obrasce za upite i praktične digitalne alate za male firme",
  targetIndustries: [
    "obrti",
    "lokalne uslužne firme",
    "saloni",
    "servisi",
    "apartmani",
    "iznajmljivači",
    "prijevoznici",
    "knjigovođe",
    "male trgovine",
    "male proizvodnje"
  ],
  targetCities: [],
  preferredOffers: [
    "mini web stranica",
    "landing stranica",
    "obrazac za upite",
    "booking/request forma",
    "jednostavan katalog usluga",
    "stranica za direktne upite",
    "interni alat za zaprimanje zahtjeva",
    "AI-assisted workflow za administraciju"
  ],
  blockedIndustries: [
    "kockanje",
    "ilegalne usluge",
    "adult sadržaj",
    "oružje",
    "duhan",
    "sumnjive financijske ponude"
  ],
  defaultTone: "kratko, normalno, specifično, bez hypea, bez pritiska",
  defaultLanguage: "hr",
  minEstimatedDealValue: 299,
  maxEstimatedDealValue: 1499,
  includeOptOutLine: true
};

const settingsPatchValidator = v.object({
  targetIndustries: v.optional(v.array(v.string())),
  targetCities: v.optional(v.array(v.string())),
  preferredOffers: v.optional(v.array(v.string())),
  blockedIndustries: v.optional(v.array(v.string())),
  defaultTone: v.optional(v.string()),
  defaultLanguage: v.optional(v.union(v.literal("hr"), v.literal("en"))),
  minEstimatedDealValue: v.optional(v.number()),
  maxEstimatedDealValue: v.optional(v.number()),
  includeOptOutLine: v.optional(v.boolean()),
  founderName: v.optional(v.string()),
  companyName: v.optional(v.string()),
  companyDescription: v.optional(v.string())
});

type ReadCtx = GenericQueryCtx<GenericDataModel> | GenericMutationCtx<GenericDataModel>;

async function readSettings(ctx: ReadCtx) {
  const row = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", settingsKey)).first();
  const stored =
    row && typeof row.value === "object" && row.value !== null && !Array.isArray(row.value)
      ? (row.value as Partial<ICPSettings>)
      : {};
  return { ...defaultSettings, ...stored };
}

async function writeSettings(ctx: GenericMutationCtx<GenericDataModel>, value: ICPSettings) {
  const updatedAt = Date.now();
  const existing = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", settingsKey)).first();
  if (existing) {
    await ctx.db.patch(existing._id as Parameters<typeof ctx.db.patch>[0], { value, updatedAt });
    return existing._id;
  }
  return await ctx.db.insert("settings", { key: settingsKey, value, updatedAt });
}

export const getSettings = queryGeneric({
  args: {},
  handler: async (ctx) => {
    return await readSettings(ctx);
  }
});

export const updateSettings = mutationGeneric({
  args: { patch: settingsPatchValidator },
  handler: async (ctx, args) => {
    const current = await readSettings(ctx);
    const next = { ...current, ...args.patch };
    await writeSettings(ctx, next);
    return next;
  }
});

export const resetSettingsToDefaults = mutationGeneric({
  args: {},
  handler: async (ctx) => {
    await writeSettings(ctx, defaultSettings);
    return defaultSettings;
  }
});

export const getSetting = queryGeneric({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", args.key)).first();
  }
});

export const setSetting = mutationGeneric({
  args: { key: v.string(), value: v.any() },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("settings").withIndex("by_key", (q) => q.eq("key", args.key)).first();
    const updatedAt = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id as Parameters<typeof ctx.db.patch>[0], { value: args.value, updatedAt });
      return existing._id;
    }
    return await ctx.db.insert("settings", { key: args.key, value: args.value, updatedAt });
  }
});
