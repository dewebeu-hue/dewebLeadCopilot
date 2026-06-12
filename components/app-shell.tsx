"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarDays, Columns3, FileUp, ListChecks, LogOut, Search, Settings, UsersRound } from "lucide-react";
import { AddLeadDialog } from "@/components/add-lead-dialog";
import { useLeadData } from "@/components/lead-data-provider";
import { cn } from "@/lib/cn";

const navItems = [
  { href: "/", label: "Dashboard", icon: BarChart3 },
  { href: "/today", label: "Today", icon: CalendarDays },
  { href: "/leads", label: "Leads", icon: UsersRound },
  { href: "/funnel", label: "Funnel", icon: Columns3 },
  { href: "/followups", label: "Follow-ups", icon: ListChecks },
  { href: "/imports", label: "Imports", icon: FileUp },
  { href: "/settings", label: "Settings", icon: Settings }
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { clearError, errorMessage } = useLeadData();

  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white lg:block">
        <div className="flex h-16 items-center gap-3 border-b border-line px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-sm font-bold text-white">
            d
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">deweb Lead Copilot</p>
            <p className="text-xs text-muted">Manual outreach MVP</p>
          </div>
        </div>
        <nav className="grid gap-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition",
                  active ? "bg-blue-50 text-accent" : "text-muted hover:bg-slate-50 hover:text-ink"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="absolute inset-x-0 bottom-0 grid gap-3 border-t border-line p-4">
          <div className="rounded-md bg-slate-50 p-3">
            <p className="text-xs font-semibold text-ink">Safety mode</p>
            <p className="mt-1 text-xs leading-5 text-muted">No automated email sending or scraping in V1.</p>
          </div>
          <form action="/api/auth/logout" method="post">
            <button className="flex h-9 w-full items-center gap-2 rounded-md px-3 text-sm font-medium text-muted hover:bg-slate-50 hover:text-ink" type="submit">
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </form>
        </div>
      </aside>

      <div data-testid="app-content-shell" className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 min-w-0 border-b border-line bg-white/92 backdrop-blur">
          <div className="flex h-16 min-w-0 items-center gap-4 px-4 sm:px-6">
            <div className="min-w-0 flex-1 lg:hidden">
              <p className="truncate text-sm font-semibold text-ink">deweb Lead Copilot</p>
            </div>
            <div className="hidden h-9 max-w-xl flex-1 items-center gap-2 rounded-md border border-line bg-slate-50 px-3 text-sm text-muted shadow-sm md:flex">
              <Search className="h-4 w-4" />
              Search lives on the Leads page
            </div>
            <AddLeadDialog />
          </div>
          <nav className="flex min-w-0 gap-1 overflow-x-auto border-t border-line px-2 py-2 lg:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex h-9 shrink-0 items-center gap-2 rounded-md px-3 text-xs font-medium",
                    active ? "bg-blue-50 text-accent" : "text-muted"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">
          {errorMessage ? (
            <div className="mx-auto mb-4 flex max-w-7xl items-start justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-danger">
              <p>{errorMessage}</p>
              <button className="font-medium" onClick={clearError} type="button">
                Dismiss
              </button>
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
