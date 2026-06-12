import type { ICPSettings, Lead, LeadAnalysis, LeadFit, LeadPriority, LeadStatus } from "./types";

export const defaultICPSettings: ICPSettings = {
  founderName: "Dinko",
  companyName: "deweb",
  companyDescription:
    "mali digitalni studio koji izrađuje jednostavne web stranice, landing stranice, obrasce za upite i praktične digitalne alate za male firme",
  targetIndustries: [
    "obrti",
    "lokalne uslužne firme",
    "saloni",
    "servisi",
    "apartmani",
    "iznajmljivači",
    "prijevoznici",
    "knjigovođe",
    "male trgovine",
    "male proizvodnje"
  ],
  targetCities: [],
  preferredOffers: [
    "mini web stranica",
    "landing stranica",
    "obrazac za upite",
    "booking/request forma",
    "jednostavan katalog usluga",
    "stranica za direktne upite",
    "interni alat za zaprimanje zahtjeva",
    "AI-assisted workflow za administraciju"
  ],
  blockedIndustries: [
    "kockanje",
    "ilegalne usluge",
    "adult sadržaj",
    "oružje",
    "duhan",
    "sumnjive financijske ponude"
  ],
  defaultTone: "kratko, normalno, specifično, bez hypea, bez pritiska",
  defaultLanguage: "hr",
  minEstimatedDealValue: 299,
  maxEstimatedDealValue: 1499,
  includeOptOutLine: true
};

const terminalStatuses: LeadStatus[] = ["do_not_contact", "won", "lost"];

export function clampLeadScore(score: number): number {
  return Math.min(100, Math.max(1, Math.round(score)));
}

export function calculatePriorityFromScore(score: number): LeadPriority {
  const clamped = clampLeadScore(score);
  if (clamped >= 80) return "high";
  if (clamped >= 50) return "medium";
  return "low";
}

export function calculateFitFromScore(score: number): LeadFit {
  const clamped = clampLeadScore(score);
  if (clamped >= 85) return "excellent";
  if (clamped >= 70) return "good";
  if (clamped >= 40) return "okay";
  return "bad";
}

export function hasContactPath(lead: Lead): boolean {
  return Boolean(
    lead.publicEmail.trim() ||
      lead.publicPhone.trim() ||
      lead.website.trim() ||
      lead.facebookUrl.trim() ||
      lead.instagramUrl.trim() ||
      lead.linkedinUrl.trim()
  );
}

export function needsResearch(lead: Lead, latestAnalysis?: Pick<LeadAnalysis, "dataConfidence"> | null): boolean {
  if (!hasContactPath(lead)) {
    return true;
  }
  return typeof latestAnalysis?.dataConfidence === "number" && latestAnalysis.dataConfidence < 50;
}

export function isReadyToContact(lead: Lead, latestAnalysis?: Pick<LeadAnalysis, "leadScore"> | null): boolean {
  const score = lead.leadScore ?? latestAnalysis?.leadScore ?? 0;
  return score >= 50 && hasContactPath(lead) && !terminalStatuses.includes(lead.status);
}

export function getRecommendedStatus(lead: Lead, latestAnalysis?: Pick<LeadAnalysis, "dataConfidence" | "leadScore"> | null): LeadStatus {
  if (terminalStatuses.includes(lead.status)) {
    return lead.status;
  }
  if (needsResearch(lead, latestAnalysis)) {
    return "research";
  }
  if (isReadyToContact(lead, latestAnalysis)) {
    return "ready_to_contact";
  }
  return lead.status;
}

export function formatPriceRange(min: number, max: number): string {
  return `${Math.round(min)}-${Math.round(max)} EUR`;
}

export function getStatusLabel(status: LeadStatus): string {
  const labels: Record<LeadStatus, string> = {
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
  return labels[status];
}

export function getPriorityLabel(priority: LeadPriority): string {
  const labels: Record<LeadPriority, string> = {
    low: "Low",
    medium: "Medium",
    high: "High"
  };
  return labels[priority];
}

export function normalizeICPSettings(value: Partial<ICPSettings> | null | undefined): ICPSettings {
  return {
    ...defaultICPSettings,
    ...value,
    targetIndustries: value?.targetIndustries?.length ? value.targetIndustries : defaultICPSettings.targetIndustries,
    targetCities: value?.targetCities ?? defaultICPSettings.targetCities,
    preferredOffers: value?.preferredOffers?.length ? value.preferredOffers : defaultICPSettings.preferredOffers,
    blockedIndustries: value?.blockedIndustries?.length ? value.blockedIndustries : defaultICPSettings.blockedIndustries,
    defaultLanguage: value?.defaultLanguage === "en" ? "en" : "hr",
    minEstimatedDealValue: value?.minEstimatedDealValue ?? defaultICPSettings.minEstimatedDealValue,
    maxEstimatedDealValue: value?.maxEstimatedDealValue ?? defaultICPSettings.maxEstimatedDealValue,
    includeOptOutLine: value?.includeOptOutLine ?? defaultICPSettings.includeOptOutLine
  };
}
