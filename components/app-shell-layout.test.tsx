import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/funnel",
  useRouter: () => ({ push: vi.fn() })
}));

vi.mock("@/components/lead-data-provider", () => ({
  useLeadData: () => ({
    addLead: vi.fn(),
    clearError: vi.fn(),
    errorMessage: null
  })
}));

describe("AppShell responsive layout", () => {
  it("allows page content to shrink so horizontal scroll stays inside child surfaces", () => {
    render(
      <AppShell>
        <div>Funnel content</div>
      </AppShell>
    );

    expect(screen.getByTestId("app-content-shell")).toHaveClass("min-w-0");
  });
});
