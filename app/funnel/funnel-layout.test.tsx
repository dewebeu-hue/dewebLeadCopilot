import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FunnelPage from "./page";
import type { Lead } from "@/lib/types";

const lead: Lead = {
  id: "lead_1",
  companyName: "Studio Forma",
  industry: "Architecture",
  city: "Zagreb",
  website: "https://studio-forma.example",
  facebookUrl: "",
  instagramUrl: "",
  linkedinUrl: "",
  publicEmail: "hello@studio-forma.example",
  publicPhone: "",
  source: "Manual",
  sourceUrl: "https://studio-forma.example",
  status: "new",
  priority: "high",
  leadScore: 86,
  observedProblem: "Weak inquiry path",
  suggestedOffer: "A focused landing page plus inquiry flow for premium residential projects.",
  estimatedValue: 2400,
  lastContactedAt: null,
  nextFollowUpAt: Date.UTC(2026, 5, 15, 9),
  notes: "",
  doNotContact: false,
  createdAt: Date.UTC(2026, 5, 12),
  updatedAt: Date.UTC(2026, 5, 12)
};

vi.mock("@/components/lead-data-provider", () => ({
  useLeadData: () => ({
    leads: [lead],
    analyses: [],
    messages: [],
    followUps: [],
    generateMessages: vi.fn(),
    markContacted: vi.fn(),
    updateLeadStatus: vi.fn(),
    pendingAction: null,
    copyMessage: vi.fn(),
    copyAndMarkMessageSent: vi.fn(),
    markMessageSent: vi.fn()
  })
}));

describe("Funnel layout", () => {
  it("uses readable horizontal columns and non-cramped card controls", () => {
    render(<FunnelPage />);

    expect(screen.getByRole("region", { name: "Funnel board" })).toHaveClass("min-w-0", "overflow-x-auto", "pb-4");
    expect(screen.getByTestId("funnel-board-track")).toHaveClass("flex", "min-w-max");
    expect(screen.getByRole("region", { name: "New funnel column" })).toHaveClass("w-[320px]", "shrink-0");
    expect(screen.getByTestId("funnel-card-lead_1")).toHaveClass("break-words");
    expect(screen.getByRole("button", { name: "Generate message" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Mark contacted" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: "Lead status" })).toHaveClass("w-full");
  });
});
