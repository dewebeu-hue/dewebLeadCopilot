"use client";

import { useLeadData } from "@/components/lead-data-provider";
import { Select } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { leadStatusLabels, leadStatuses } from "@/lib/lead-rules";
import type { LeadStatus } from "@/lib/types";

export function LeadStatusSelect({
  leadId,
  value,
  className
}: {
  leadId: string;
  value: LeadStatus;
  className?: string;
}) {
  const { pendingAction, updateLeadStatus } = useLeadData();

  return (
    <Select
      aria-label="Lead status"
      value={value}
      disabled={pendingAction === `status:${leadId}`}
      onChange={(event) => updateLeadStatus(leadId, event.target.value as LeadStatus)}
      className={cn("h-8 text-xs", className)}
    >
      {leadStatuses.map((status) => (
        <option key={status} value={status}>
          {leadStatusLabels[status]}
        </option>
      ))}
    </Select>
  );
}
