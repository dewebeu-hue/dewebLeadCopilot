import { describe, expect, it } from "vitest";
import {
  calculateFitFromScore,
  calculatePriorityFromScore,
  clampLeadScore,
  defaultICPSettings,
  formatPriceRange,
  hasContactPath,
  isReadyToContact,
  needsResearch
} from "./sales";
import type { Lead, LeadAnalysis } from "./types";

const baseLead: Lead = {
  id: "lead_1",
  companyName: "Mali Servis",
  industry: "servisi",
  city: "Zagreb",
  website: "https://mali-servis.example",
  facebookUrl: "",
  instagramUrl: "",
  linkedinUrl: "",
  publicEmail: "info@mali-servis.example",
  publicPhone: "",
  source: "Manual",
  sourceUrl: "",
  status: "new",
  priority: "medium",
  leadScore: 68,
  observedProblem: "",
  suggestedOffer: "",
  estimatedValue: 699,
  lastContactedAt: null,
  nextFollowUpAt: null,
  notes: "",
  doNotContact: false,
  createdAt: Date.UTC(2026, 5, 12),
  updatedAt: Date.UTC(2026, 5, 12)
};

const analysis: LeadAnalysis = {
  id: "analysis_1",
  leadId: baseLead.id,
  leadScore: 68,
  fit: "okay",
  mainProblem: "Nema jasnog obrasca za upite.",
  whyNow: "Dovoljno podataka za prvi pristup.",
  suggestedOffer: "Mini web stranica s obrascem za upite.",
  offerPriceRange: "299-999 EUR",
  bestChannel: "email",
  openingAngle: "Kratko ponuditi primjer obrasca.",
  risks: [],
  nextStep: "Poslati soft intro.",
  dataConfidence: 75,
  createdAt: Date.UTC(2026, 5, 12)
};

describe("sales helper rules", () => {
  it("calculates score bands for priority and fit", () => {
    expect(calculatePriorityFromScore(49)).toBe("low");
    expect(calculatePriorityFromScore(50)).toBe("medium");
    expect(calculatePriorityFromScore(80)).toBe("high");

    expect(calculateFitFromScore(39)).toBe("bad");
    expect(calculateFitFromScore(40)).toBe("okay");
    expect(calculateFitFromScore(70)).toBe("good");
    expect(calculateFitFromScore(85)).toBe("excellent");
  });

  it("clamps lead scores into the accepted 1-100 range", () => {
    expect(clampLeadScore(-5)).toBe(1);
    expect(clampLeadScore(0)).toBe(1);
    expect(clampLeadScore(101)).toBe(100);
    expect(clampLeadScore(73)).toBe(73);
  });

  it("detects contact paths and research need from contact data and confidence", () => {
    expect(hasContactPath(baseLead)).toBe(true);
    expect(needsResearch(baseLead, analysis)).toBe(false);

    const noContactLead = {
      ...baseLead,
      website: "",
      publicEmail: "",
      publicPhone: "",
      facebookUrl: "",
      instagramUrl: "",
      linkedinUrl: ""
    };

    expect(hasContactPath(noContactLead)).toBe(false);
    expect(needsResearch(noContactLead, analysis)).toBe(true);
    expect(needsResearch(baseLead, { ...analysis, dataConfidence: 49 })).toBe(true);
  });

  it("detects ready-to-contact leads with score, contact path, and active status", () => {
    expect(isReadyToContact(baseLead, analysis)).toBe(true);
    expect(isReadyToContact({ ...baseLead, leadScore: 49 }, analysis)).toBe(false);
    expect(isReadyToContact({ ...baseLead, status: "won" }, analysis)).toBe(false);
    expect(isReadyToContact({ ...baseLead, publicEmail: "", publicPhone: "", website: "" }, analysis)).toBe(false);
  });

  it("exposes deweb ICP defaults and formats configured price range", () => {
    expect(defaultICPSettings.founderName).toBe("Dinko");
    expect(defaultICPSettings.companyName).toBe("deweb");
    expect(defaultICPSettings.defaultLanguage).toBe("hr");
    expect(defaultICPSettings.preferredOffers).toContain("mini web stranica");
    expect(formatPriceRange(defaultICPSettings.minEstimatedDealValue, defaultICPSettings.maxEstimatedDealValue)).toBe(
      "299-1499 EUR"
    );
  });
});
