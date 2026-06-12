import { describe, expect, it } from "vitest";
import { leadsToCsv } from "./export";
import type { Lead } from "./types";

const baseLead: Lead = {
  id: "lead_1",
  companyName: "Acme",
  industry: "Tourism",
  city: "Zagreb",
  website: "https://acme.example",
  facebookUrl: "",
  instagramUrl: "",
  linkedinUrl: "",
  publicEmail: "info@acme.example",
  publicPhone: "",
  source: "Manual",
  sourceUrl: "https://source.example",
  status: "ready_to_contact",
  priority: "high",
  leadScore: 88,
  observedProblem: "",
  suggestedOffer: "",
  estimatedValue: 2500,
  lastContactedAt: null,
  nextFollowUpAt: Date.UTC(2026, 5, 15, 9),
  notes: "Needs better ads",
  doNotContact: false,
  createdAt: Date.UTC(2026, 5, 12),
  updatedAt: Date.UTC(2026, 5, 12)
};

describe("leadsToCsv", () => {
  it("exports lead rows with stable headers", () => {
    const csv = leadsToCsv([baseLead]);

    expect(csv.split("\n")[0]).toBe(
      "Company,Status,Priority,Score,Industry,City,Website,Public email,Public phone,Source,Source URL,Estimated value,Do not contact,Last contacted,Next follow-up,Notes"
    );
    expect(csv).toContain("Acme,ready_to_contact,high,88,Tourism,Zagreb");
    expect(csv).toContain("2026-06-15T09:00:00.000Z");
  });

  it("escapes commas, quotes, and new lines", () => {
    const csv = leadsToCsv([
      {
        ...baseLead,
        companyName: 'Cafe "Mali", Zagreb',
        notes: "First line\nSecond line"
      }
    ]);

    expect(csv).toContain('"Cafe ""Mali"", Zagreb"');
    expect(csv).toContain('"First line\nSecond line"');
  });
});
