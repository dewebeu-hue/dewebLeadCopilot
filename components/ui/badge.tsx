import { cn } from "@/lib/cn";
import type { LeadPriority, LeadStatus } from "@/lib/types";

const statusClass: Record<LeadStatus, string> = {
  new: "bg-slate-100 text-slate-700",
  research: "bg-blue-50 text-blue-700",
  ready_to_contact: "bg-emerald-50 text-emerald-700",
  contacted: "bg-cyan-50 text-cyan-700",
  replied: "bg-indigo-50 text-indigo-700",
  proposal_sent: "bg-amber-50 text-amber-700",
  won: "bg-green-50 text-green-700",
  lost: "bg-red-50 text-red-700",
  do_not_contact: "bg-zinc-200 text-zinc-700"
};

const priorityClass: Record<LeadPriority, string> = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-amber-50 text-warning",
  high: "bg-red-50 text-danger"
};

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-md px-2 text-xs font-medium leading-none",
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, label }: { status: LeadStatus; label: string }) {
  return <Badge className={statusClass[status]}>{label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: LeadPriority }) {
  return <Badge className={priorityClass[priority]}>{priority}</Badge>;
}
