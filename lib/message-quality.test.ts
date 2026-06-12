import { describe, expect, it } from "vitest";
import { generateFallbackMessages, validateGeneratedMessages } from "./message-quality";
import { defaultICPSettings } from "./sales";
import type { Lead } from "./types";

const lead: Lead = {
  id: "lead_1",
  companyName: "Kvarner Servis",
  industry: "servisi",
  city: "Rijeka",
  website: "",
  facebookUrl: "https://facebook.com/kvarner-servis",
  instagramUrl: "",
  linkedinUrl: "",
  publicEmail: "info@kvarner-servis.example",
  publicPhone: "",
  source: "Manual",
  sourceUrl: "",
  status: "new",
  priority: "medium",
  leadScore: 64,
  observedProblem: "Nije naveden jednostavan obrazac za upite.",
  suggestedOffer: "mini web stranica s obrascem za upite",
  estimatedValue: 699,
  lastContactedAt: null,
  nextFollowUpAt: null,
  notes: "",
  doNotContact: false,
  createdAt: Date.UTC(2026, 5, 12),
  updatedAt: Date.UTC(2026, 5, 12)
};

describe("message quality rules", () => {
  it("rejects obvious hype, pressure, and fake claims without failing all messages", () => {
    const result = validateGeneratedMessages([
      {
        type: "soft_intro",
        channel: "email",
        body: "Pozdrav, radim male web stranice i mogu poslati kratak primjer bez obaveze.",
        whyThisMessage: "Kratak prvi kontakt.",
        riskLevel: "low"
      },
      {
        type: "direct_offer",
        channel: "email",
        body: "Garantiramo revolucionarno rjesenje i 300% rast. Morate odgovoriti hitno.",
        whyThisMessage: "Previse agresivno.",
        riskLevel: "high"
      },
      {
        type: "follow_up",
        channel: "email",
        body: "Pozdrav, razgovarali smo prosli tjedan i preporucili su vas.",
        whyThisMessage: "Izmislja odnos.",
        riskLevel: "high"
      }
    ]);

    expect(result.validMessages).toHaveLength(1);
    expect(result.rejectedMessages).toHaveLength(2);
    expect(result.warnings.join(" ")).toContain("direct_offer");
    expect(result.warnings.join(" ")).toContain("follow_up");
  });

  it("rejects empty and overlong message bodies", () => {
    const result = validateGeneratedMessages([
      {
        type: "soft_intro",
        channel: "email",
        body: "",
        whyThisMessage: "Prazno.",
        riskLevel: "high"
      },
      {
        type: "direct_offer",
        channel: "email",
        body: "a".repeat(901),
        whyThisMessage: "Predugo.",
        riskLevel: "medium"
      }
    ]);

    expect(result.validMessages).toHaveLength(0);
    expect(result.rejectedMessages).toHaveLength(2);
    expect(result.warnings.some((warning) => warning.includes("empty"))).toBe(true);
    expect(result.warnings.some((warning) => warning.includes("900"))).toBe(true);
  });

  it("generates Croatian fallback templates labeled as fallback drafts", () => {
    const messages = generateFallbackMessages(lead, defaultICPSettings);

    expect(messages).toHaveLength(5);
    expect(messages.map((message) => message.type)).toEqual([
      "soft_intro",
      "direct_offer",
      "follow_up",
      "phone_script",
      "facebook_message"
    ]);
    expect(messages.every((message) => message.isFallback)).toBe(true);
    expect(messages[0].body).toContain("Dinko");
    expect(messages[0].body).toContain("deweba");
    expect(messages[0].body).toContain("Kvarner Servis");
    expect(messages[0].body.length).toBeLessThanOrEqual(900);
  });
});
