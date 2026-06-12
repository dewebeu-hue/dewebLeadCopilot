import OpenAI from "openai";
import { z } from "zod";
import { actionGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";

const getLeadRef = makeFunctionReference<"query">("leads:getLead");
const getLatestAnalysisRef = makeFunctionReference<"query">("analyses:getLatestAnalysisForLead");
const saveAnalysisRef = makeFunctionReference<"mutation">("analyses:saveAnalysisForLead");
const saveMessagesRef = makeFunctionReference<"mutation">("messages:saveGeneratedMessages");
const getSettingsRef = makeFunctionReference<"query">("settings:getSettings");

const expectedMessageTypes = ["soft_intro", "direct_offer", "follow_up", "phone_script", "facebook_message"] as const;

const scoreBreakdownSchema = z.object({
  businessFit: z.number().min(0).max(25),
  visibleNeed: z.number().min(0).max(25),
  reachability: z.number().min(0).max(20),
  dealPotential: z.number().min(0).max(20),
  timing: z.number().min(0).max(10)
});

const analysisSchema = z.object({
  leadScore: z.number().min(1).max(100),
  fit: z.enum(["bad", "okay", "good", "excellent"]),
  mainProblem: z.string().min(1),
  whyNow: z.string().min(1),
  suggestedOffer: z.string().min(1),
  offerPriceRange: z.string().min(1),
  bestChannel: z.enum(["email", "phone", "whatsapp", "facebook", "linkedin"]),
  openingAngle: z.string().min(1),
  risks: z.array(z.string()),
  nextStep: z.string().min(1),
  dataConfidence: z.number().min(1).max(100),
  scoreBreakdown: scoreBreakdownSchema,
  missingInfo: z.array(z.string()),
  personalizationHooks: z.array(z.string()),
  recommendedFirstAction: z.string().min(1),
  badFitReason: z.string().optional(),
  suggestedPackage: z.object({
    name: z.string().min(1),
    description: z.string().min(1),
    estimatedPriceRange: z.string().min(1),
    deliveryEstimate: z.string().min(1)
  })
});

const messageSchema = z.object({
  type: z.enum(expectedMessageTypes),
  channel: z.enum(["email", "phone", "whatsapp", "facebook", "linkedin"]),
  subject: z.string().optional(),
  body: z.string().min(1).max(900),
  whyThisMessage: z.string().min(1),
  riskLevel: z.enum(["low", "medium", "high"])
});

const messagesSchema = z
  .object({
    messages: z.array(messageSchema).length(5)
  })
  .superRefine((value, ctx) => {
    const actual = value.messages.map((message) => message.type);
    for (const expected of expectedMessageTypes) {
      if (!actual.includes(expected)) {
        ctx.addIssue({
          code: "custom",
          message: `Missing message type ${expected}`
        });
      }
    }
  });

const analysisJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    leadScore: { type: "number", minimum: 1, maximum: 100 },
    fit: { type: "string", enum: ["bad", "okay", "good", "excellent"] },
    mainProblem: { type: "string" },
    whyNow: { type: "string" },
    suggestedOffer: { type: "string" },
    offerPriceRange: { type: "string" },
    bestChannel: { type: "string", enum: ["email", "phone", "whatsapp", "facebook", "linkedin"] },
    openingAngle: { type: "string" },
    risks: { type: "array", items: { type: "string" } },
    nextStep: { type: "string" },
    dataConfidence: { type: "number", minimum: 1, maximum: 100 },
    scoreBreakdown: {
      type: "object",
      additionalProperties: false,
      properties: {
        businessFit: { type: "number", minimum: 0, maximum: 25 },
        visibleNeed: { type: "number", minimum: 0, maximum: 25 },
        reachability: { type: "number", minimum: 0, maximum: 20 },
        dealPotential: { type: "number", minimum: 0, maximum: 20 },
        timing: { type: "number", minimum: 0, maximum: 10 }
      },
      required: ["businessFit", "visibleNeed", "reachability", "dealPotential", "timing"]
    },
    missingInfo: { type: "array", items: { type: "string" } },
    personalizationHooks: { type: "array", items: { type: "string" } },
    recommendedFirstAction: { type: "string" },
    badFitReason: { type: "string" },
    suggestedPackage: {
      type: "object",
      additionalProperties: false,
      properties: {
        name: { type: "string" },
        description: { type: "string" },
        estimatedPriceRange: { type: "string" },
        deliveryEstimate: { type: "string" }
      },
      required: ["name", "description", "estimatedPriceRange", "deliveryEstimate"]
    }
  },
  required: [
    "leadScore",
    "fit",
    "mainProblem",
    "whyNow",
    "suggestedOffer",
    "offerPriceRange",
    "bestChannel",
    "openingAngle",
    "risks",
    "nextStep",
    "dataConfidence",
    "scoreBreakdown",
    "missingInfo",
    "personalizationHooks",
    "recommendedFirstAction",
    "badFitReason",
    "suggestedPackage"
  ]
} as const;

const messagesJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    messages: {
      type: "array",
      minItems: 5,
      maxItems: 5,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          type: { type: "string", enum: expectedMessageTypes },
          channel: { type: "string", enum: ["email", "phone", "whatsapp", "facebook", "linkedin"] },
          subject: { type: "string" },
          body: { type: "string", maxLength: 900 },
          whyThisMessage: { type: "string" },
          riskLevel: { type: "string", enum: ["low", "medium", "high"] }
        },
        required: ["type", "channel", "subject", "body", "whyThisMessage", "riskLevel"]
      }
    }
  },
  required: ["messages"]
} as const;

type ActionResult<T> = { ok: true; data: T; warnings?: string[] } | { ok: false; error: string; warnings?: string[] };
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
type LeadForMessages = {
  companyName: string;
  suggestedOffer?: string;
};

const forbiddenPatterns = [
  /revolucionar/i,
  /garantiramo/i,
  /300%/i,
  /najbolji na tr(?:ž|z)i(?:š|s)tu/i,
  /bez konkurencije/i,
  /hitno/i,
  /morate/i,
  /na(?:š|s) tim stru(?:č|c)njaka/i
];
const fakeClaimPatterns = [/razgovarali smo/i, /preporu(?:č|c)ili su vas/i, /rekli su mi da/i];

function getClient(): ActionResult<OpenAI> {
  if (!process.env.OPENAI_API_KEY) {
    return {
      ok: false,
      error: "AI analiza nije dostupna jer OPENAI_API_KEY nije postavljen u Convex environment variables."
    };
  }
  return { ok: true, data: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) };
}

function parseContent(content: string | null | undefined): unknown {
  if (!content) {
    throw new Error("OpenAI returned an empty response.");
  }
  return JSON.parse(content);
}

function clampScore(score: number) {
  return Math.min(100, Math.max(1, Math.round(score)));
}

function normalizeAnalysisScore(analysis: z.infer<typeof analysisSchema>) {
  const sum =
    analysis.scoreBreakdown.businessFit +
    analysis.scoreBreakdown.visibleNeed +
    analysis.scoreBreakdown.reachability +
    analysis.scoreBreakdown.dealPotential +
    analysis.scoreBreakdown.timing;
  const leadScore = clampScore(sum);
  const fit: z.infer<typeof analysisSchema>["fit"] =
    leadScore >= 85 ? "excellent" : leadScore >= 70 ? "good" : leadScore >= 40 ? "okay" : "bad";
  return { ...analysis, leadScore, fit };
}

function messageReasons(body: string) {
  const reasons: string[] = [];
  const text = body.trim();
  if (!text) reasons.push("body is empty");
  if (text.length > 900) reasons.push("body is over 900 characters");
  if (forbiddenPatterns.some((pattern) => pattern.test(text))) reasons.push("forbidden hype or pressure language");
  if (fakeClaimPatterns.some((pattern) => pattern.test(text))) reasons.push("likely fake claim");
  if (!/(pozdrav|mogu|ako|upit|stran|obrazac|želite|zelite)/i.test(text)) reasons.push("message is not Croatian enough");
  return reasons;
}

function validateMessages(messages: z.infer<typeof messageSchema>[]) {
  const validMessages: z.infer<typeof messageSchema>[] = [];
  const warnings: string[] = [];
  for (const message of messages) {
    const reasons = messageReasons(message.body);
    if (reasons.length) {
      warnings.push(`${message.type}: ${reasons.join(", ")}`);
    } else {
      validMessages.push(message);
    }
  }
  return { validMessages, warnings };
}

function fallbackMessages(lead: LeadForMessages, settings: ICPSettings): z.infer<typeof messageSchema>[] {
  const offer = lead.suggestedOffer || settings.preferredOffers[0] || "mini web stranica";
  const optOut = settings.includeOptOutLine ? "\n\nAko nije relevantno, slobodno ignorirajte poruku." : "";
  const cta = "Mogu vam poslati kratak primjer kako bi to izgledalo, bez obaveze.";
  return [
    {
      type: "soft_intro",
      channel: "email",
      subject: `Kratka ideja za ${lead.companyName}`,
      body: `Pozdrav,\n\njavljam se kratko iz deweba. Ja sam ${settings.founderName} i radim jednostavne web stranice i obrasce za upite za male firme.\n\nZa ${lead.companyName} bi možda imalo smisla složiti ${offer}.\n\n${cta}${optOut}`,
      whyThisMessage: "Fallback poruka kada OpenAI nije dostupan.",
      riskLevel: "low"
    },
    {
      type: "direct_offer",
      channel: "email",
      subject: `Prijedlog za ${lead.companyName}`,
      body: `Pozdrav,\n\nja sam ${settings.founderName} iz deweba. Radim male web stranice, landing stranice i obrasce za upite u rasponu ${settings.minEstimatedDealValue}-${settings.maxEstimatedDealValue} EUR.\n\nZa ${lead.companyName} bi mogao imati smisla paket: ${offer}.\n\nIma li smisla da vam pošaljem kratak prijedlog?${optOut}`,
      whyThisMessage: "Direktniji fallback s jasnom ponudom.",
      riskLevel: "low"
    },
    {
      type: "follow_up",
      channel: "email",
      subject: "Kratki follow-up",
      body: `Pozdrav,\n\nsamo kratko pratim prethodnu poruku oko teme: ${offer}.\n\nAko želite, mogu složiti mini primjer na temelju vaših usluga. Ako nije trenutak, neću dalje gnjaviti.`,
      whyThisMessage: "Nenametljiv follow-up.",
      riskLevel: "low"
    },
    {
      type: "phone_script",
      channel: "phone",
      subject: "",
      body: `Pozdrav, ovdje ${settings.founderName} iz deweba. Radim jednostavne web stranice i obrasce za upite za male firme. Zovem kratko jer mislim da bi za ${lead.companyName} možda imao smisla ${offer}. Mogu vam poslati kratak primjer na email ili poruku, bez obaveze. Kome bi bilo najbolje to poslati?`,
      whyThisMessage: "Telefonski skript za traženje dozvole za slanje primjera.",
      riskLevel: "low"
    },
    {
      type: "facebook_message",
      channel: "facebook",
      subject: "",
      body: `Pozdrav, ja sam ${settings.founderName} iz deweba. Radim male web stranice i obrasce za upite za lokalne firme. Za ${lead.companyName} bi možda imao smisla ${offer}. Mogu poslati kratak primjer kako bi to izgledalo, bez obaveze.`,
      whyThisMessage: "Kratka poruka za Facebook bez izmišljenih tvrdnji.",
      riskLevel: "low"
    }
  ];
}

export const analyzeLead = actionGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args): Promise<ActionResult<z.infer<typeof analysisSchema>>> => {
    const lead = await ctx.runQuery(getLeadRef, { leadId: args.leadId });
    if (!lead) {
      return { ok: false, error: "Lead not found." };
    }
    const settings = (await ctx.runQuery(getSettingsRef, {})) as ICPSettings;

    const client = getClient();
    if (!client.ok) {
      return client;
    }

    try {
      const response = await client.data.chat.completions.create({
        model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
        messages: [
          {
            role: "system",
            content:
              "You are a B2B sales analyst for deweb, a small Croatian digital studio. Evaluate whether a company is a good sales lead for simple, practical digital services. deweb sells mini websites, landing pages, inquiry forms, booking/request forms, simple internal tools, lightweight AI-assisted workflows, direct inquiry pages, and simple client intake forms. deweb needs first revenue quickly, so prefer offers that can realistically be sold for 299-999 EUR unless the lead clearly supports a larger offer. Analyze only the information provided. Do not browse the web. Do not invent facts. Do not claim you saw something unless it is present in the lead data. If information is missing, say what is missing. Prefer practical sales judgment over generic marketing language. Return only valid JSON matching the requested schema. Natural language fields must be Croatian."
          },
          {
            role: "user",
            content: JSON.stringify({
              lead,
              icpSettings: settings,
              scoringRubric: {
                total: "1-100, roughly sum of all buckets",
                businessFit: "0-25; 20-25 clear target customer, 10-19 possible fit, 1-9 weak fit, 0 blocked/irrelevant",
                visibleNeed: "0-25; 20-25 obvious missing website/forms/funnel/manual process, 10-19 possible need, 1-9 weak evidence",
                reachability: "0-20; 15-20 public email/phone/social/website contact, 8-14 weak path, 1-7 hard, 0 none",
                dealPotential: "0-20; 15-20 likely 499-1499 EUR, 8-14 likely 299-699 EUR, 1-7 unclear/low",
                timing: "0-10; 8-10 strong reason now, 4-7 some reason, 1-3 weak",
                priority: "80-100 high, 50-79 medium, below 50 low",
                fit: "85-100 excellent, 70-84 good, 40-69 okay, below 40 bad",
                blockedIndustry: "score below 20 and fit bad"
              },
              requiredOutput: "Croatian analysis fields, scoreBreakdown, missingInfo, personalizationHooks, recommendedFirstAction, suggestedPackage"
            })
          }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "lead_analysis",
            strict: true,
            schema: analysisJsonSchema
          }
        }
      });

      const parsed = normalizeAnalysisScore(analysisSchema.parse(parseContent(response.choices[0]?.message.content)));
      await ctx.runMutation(saveAnalysisRef, { leadId: args.leadId, ...parsed });
      return { ok: true, data: parsed };
    } catch {
      return {
        ok: false,
        error: "AI analiza nije uspjela. Provjeri OPENAI_API_KEY, model ili pokusaj ponovno."
      };
    }
  }
});

export const generateMessages = actionGeneric({
  args: { leadId: v.id("leads") },
  handler: async (ctx, args): Promise<ActionResult<z.infer<typeof messageSchema>[]>> => {
    const lead = await ctx.runQuery(getLeadRef, { leadId: args.leadId });
    if (!lead) {
      return { ok: false, error: "Lead not found." };
    }
    const settings = (await ctx.runQuery(getSettingsRef, {})) as ICPSettings;

    const client = getClient();
    if (!client.ok) {
      const fallback = fallbackMessages(lead, settings).map((message) => ({
        ...message,
        isFallback: true,
        validationWarnings: ["OPENAI_API_KEY missing; generated fallback template."]
      }));
      await ctx.runMutation(saveMessagesRef, { leadId: args.leadId, messages: fallback });
      return { ok: true, data: fallback, warnings: ["OPENAI_API_KEY missing; generated fallback templates."] };
    }

    const latestAnalysis = await ctx.runQuery(getLatestAnalysisRef, { leadId: args.leadId });

    try {
      const response = await client.data.chat.completions.create({
        model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
        messages: [
          {
            role: "system",
            content:
              "You write short Croatian B2B outreach messages for deweb. deweb is a small digital studio, not a large agency. The sender is Dinko. The target is a small or medium Croatian business. Write like a normal person. Do not sound like a marketing newsletter. Do not overpromise. Do not use hype. Do not invent facts. Do not pressure the recipient. Use only the lead data and the AI analysis provided. If data is limited, keep the message more general and honest. The goal is to start a conversation or offer to send a concrete example. Return only valid JSON matching the requested schema."
          },
          {
            role: "user",
            content: JSON.stringify({
              lead,
              latestAnalysis,
              icpSettings: settings,
              messageRules: {
                types: expectedMessageTypes,
                length: "maximum 900 characters, prefer 300-700",
                language: settings.defaultLanguage,
                optOut: settings.includeOptOutLine,
                avoid: [
                  "fake familiarity",
                  "invented facts",
                  "pressure",
                  "buzzwords",
                  "claims about lost clients or results unless explicitly known"
                ],
                ctas: [
                  "Mogu vam poslati kratak primjer, bez obaveze.",
                  "Želite da vam pošaljem kako bi to izgledalo za vašu firmu?",
                  "Ima li smisla da vam pošaljem kratak prijedlog?"
                ]
              }
            })
          }
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "outreach_messages",
            strict: true,
            schema: messagesJsonSchema
          }
        }
      });

      const parsed = messagesSchema.parse(parseContent(response.choices[0]?.message.content));
      const validation = validateMessages(parsed.messages);
      if (!validation.validMessages.length) {
        return {
          ok: false,
          error: "All generated messages failed quality checks. Try again with more lead context.",
          warnings: validation.warnings
        };
      }

      const messagesToSave = validation.validMessages.map((message) => ({
        ...message,
        validationWarnings: validation.warnings
      }));
      await ctx.runMutation(saveMessagesRef, { leadId: args.leadId, messages: messagesToSave });
      return { ok: true, data: messagesToSave, warnings: validation.warnings };
    } catch {
      return {
        ok: false,
        error: "Generiranje poruka nije uspjelo. Provjeri OPENAI_API_KEY, model ili pokusaj ponovno."
      };
    }
  }
});
