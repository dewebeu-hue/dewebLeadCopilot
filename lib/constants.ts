import type { FollowUpStep, LeadPriority, LeadStatus } from "./types";

export const leadStatuses: LeadStatus[] = [
  "new",
  "research",
  "ready_to_contact",
  "contacted",
  "replied",
  "proposal_sent",
  "won",
  "lost",
  "do_not_contact"
];

export const leadStatusLabels: Record<LeadStatus, string> = {
  new: "New",
  research: "Research",
  ready_to_contact: "Ready",
  contacted: "Contacted",
  replied: "Replied",
  proposal_sent: "Proposal",
  won: "Won",
  lost: "Lost",
  do_not_contact: "Do not contact"
};

export const priorityLabels: Record<LeadPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High"
};

export const followUpStepLabels: Record<FollowUpStep, string> = {
  first_follow_up: "First follow-up",
  second_follow_up: "Second follow-up",
  proposal_follow_up: "Proposal follow-up",
  custom_follow_up: "Custom follow-up",
  no_response_review: "No-response review",
  manual: "Manual follow-up"
};

export const csvTemplate = `companyName,industry,city,website,facebookUrl,instagramUrl,linkedinUrl,publicEmail,publicPhone,sourceUrl,notes
Acme Dental,Healthcare,Zagreb,https://acme.example,,,https://linkedin.com/company/acme-dental,hello@acme.example,+385 1 123 456,https://acme.example,Strong reviews but weak booking path`;
