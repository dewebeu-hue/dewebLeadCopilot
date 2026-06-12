import type { Lead } from "./types";

const leadExportHeaders = [
  "Company",
  "Status",
  "Priority",
  "Score",
  "Industry",
  "City",
  "Website",
  "Public email",
  "Public phone",
  "Source",
  "Source URL",
  "Estimated value",
  "Do not contact",
  "Last contacted",
  "Next follow-up",
  "Notes"
];

function csvValue(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }

  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function isoDate(value: number | null): string {
  if (!value) {
    return "";
  }
  return new Date(value).toISOString();
}

export function leadsToCsv(leads: Lead[]): string {
  const rows = leads.map((lead) => [
    lead.companyName,
    lead.status,
    lead.priority,
    lead.leadScore,
    lead.industry,
    lead.city,
    lead.website,
    lead.publicEmail,
    lead.publicPhone,
    lead.source,
    lead.sourceUrl,
    lead.estimatedValue,
    lead.doNotContact,
    isoDate(lead.lastContactedAt),
    isoDate(lead.nextFollowUpAt),
    lead.notes
  ]);

  return [leadExportHeaders, ...rows].map((row) => row.map(csvValue).join(",")).join("\n");
}
