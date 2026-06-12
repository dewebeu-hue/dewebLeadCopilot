"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { LeadDataProvider } from "@/components/lead-data-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <LeadDataProvider>
      <AppShell>{children}</AppShell>
    </LeadDataProvider>
  );
}
