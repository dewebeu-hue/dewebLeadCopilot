import type { Activity, FollowUp, GeneratedMessage, Lead, LeadAnalysis } from "./types";

const now = Date.UTC(2026, 5, 12, 9, 0, 0);
const at = (day: number, hour = 9) => Date.UTC(2026, 5, day, hour, 0, 0);

export const seedLeads: Lead[] = [
  {
    id: "lead_studio_forma",
    companyName: "Studio Forma",
    industry: "Architecture",
    city: "Zagreb",
    website: "https://studio-forma.example",
    facebookUrl: "",
    instagramUrl: "https://instagram.com/studioforma",
    linkedinUrl: "https://linkedin.com/company/studio-forma",
    publicEmail: "hello@studio-forma.example",
    publicPhone: "+385 91 111 2222",
    source: "Manual research",
    sourceUrl: "https://studio-forma.example",
    status: "ready_to_contact",
    priority: "high",
    leadScore: 86,
    observedProblem: "Strong visual work but slow quote capture and no clear conversion path.",
    suggestedOffer: "A focused landing page plus inquiry flow for premium residential projects.",
    estimatedValue: 2400,
    lastContactedAt: null,
    nextFollowUpAt: at(12, 12),
    notes: "Good fit for design-led positioning. Mention residential portfolio.",
    doNotContact: false,
    createdAt: now,
    updatedAt: now
  },
  {
    id: "lead_adria_dental",
    companyName: "Adria Dental",
    industry: "Healthcare",
    city: "Split",
    website: "https://adria-dental.example",
    facebookUrl: "https://facebook.com/adriadental",
    instagramUrl: "",
    linkedinUrl: "",
    publicEmail: "info@adria-dental.example",
    publicPhone: "+385 21 222 333",
    source: "Referral list",
    sourceUrl: "https://referrals.example/clinics",
    status: "contacted",
    priority: "high",
    leadScore: 91,
    observedProblem: "Clinic has strong reviews but appointment CTAs are fragmented across channels.",
    suggestedOffer: "Conversion audit and booking-focused website refresh.",
    estimatedValue: 3200,
    lastContactedAt: at(10),
    nextFollowUpAt: at(13),
    notes: "Owner replied to a public comment about hiring front desk help.",
    doNotContact: false,
    createdAt: at(9),
    updatedAt: at(10)
  },
  {
    id: "lead_kvarner_stays",
    companyName: "Kvarner Stays",
    industry: "Hospitality",
    city: "Rijeka",
    website: "https://kvarner-stays.example",
    facebookUrl: "",
    instagramUrl: "https://instagram.com/kvarnerstays",
    linkedinUrl: "",
    publicEmail: "book@kvarner-stays.example",
    publicPhone: "",
    source: "Instagram",
    sourceUrl: "https://instagram.com/kvarnerstays",
    status: "research",
    priority: "medium",
    leadScore: 67,
    observedProblem: "Seasonal packages are visible on social, but not captured on the site.",
    suggestedOffer: "Campaign landing page for summer direct bookings.",
    estimatedValue: 1800,
    lastContactedAt: null,
    nextFollowUpAt: null,
    notes: "Check if they use OTA-heavy booking.",
    doNotContact: false,
    createdAt: at(8),
    updatedAt: at(8)
  },
  {
    id: "lead_nova_logistika",
    companyName: "Nova Logistika",
    industry: "Logistics",
    city: "Osijek",
    website: "https://nova-logistika.example",
    facebookUrl: "",
    instagramUrl: "",
    linkedinUrl: "https://linkedin.com/company/nova-logistika",
    publicEmail: "sales@nova-logistika.example",
    publicPhone: "+385 31 444 555",
    source: "LinkedIn",
    sourceUrl: "https://linkedin.com/company/nova-logistika",
    status: "proposal_sent",
    priority: "medium",
    leadScore: 74,
    observedProblem: "B2B trust signals are thin for a company selling high-value logistics work.",
    suggestedOffer: "Service-page rewrite and case-study structure.",
    estimatedValue: 2600,
    lastContactedAt: at(6),
    nextFollowUpAt: at(14),
    notes: "Proposal sent for three service pages.",
    doNotContact: false,
    createdAt: at(5),
    updatedAt: at(6)
  },
  {
    id: "lead_terra_caffe",
    companyName: "Terra Caffe",
    industry: "Food & Beverage",
    city: "Zadar",
    website: "https://terra-caffe.example",
    facebookUrl: "https://facebook.com/terracaffe",
    instagramUrl: "https://instagram.com/terracaffe",
    linkedinUrl: "",
    publicEmail: "",
    publicPhone: "+385 23 777 888",
    source: "Manual research",
    sourceUrl: "https://terra-caffe.example",
    status: "new",
    priority: "low",
    leadScore: 42,
    observedProblem: "",
    suggestedOffer: "",
    estimatedValue: 900,
    lastContactedAt: null,
    nextFollowUpAt: null,
    notes: "Potentially too small for current offer.",
    doNotContact: false,
    createdAt: at(7),
    updatedAt: at(7)
  }
];

export const seedAnalyses: LeadAnalysis[] = [
  {
    id: "analysis_studio_forma",
    leadId: "lead_studio_forma",
    leadScore: 86,
    fit: "excellent",
    mainProblem: "The site makes the work look premium, but it does not guide qualified visitors into a clear inquiry.",
    whyNow: "The portfolio shows recent residential work and the business looks ready to capture higher-value projects.",
    suggestedOffer: "A focused conversion refresh with a stronger inquiry flow.",
    offerPriceRange: "EUR 2,000-3,000",
    bestChannel: "email",
    openingAngle: "Compliment the residential portfolio, then point out the missing inquiry path.",
    risks: ["Could already have referrals as the main source", "Needs careful tone to avoid sounding generic"],
    nextStep: "Send a soft intro with one specific conversion observation.",
    createdAt: now
  }
];

export const seedMessages: GeneratedMessage[] = [
  {
    id: "message_studio_forma_soft",
    leadId: "lead_studio_forma",
    type: "soft_intro",
    status: "draft",
    createdAt: now,
    copiedAt: null,
    sentManuallyAt: null,
    body:
      "Pozdrav Studio Forma, svidjelo mi se kako predstavljate rezidencijalne projekte. Jedna stvar koju sam primijetio: put do upita ne djeluje jednako premium kao sam portfolio. Mogu poslati 2-3 konkretne ideje ako je korisno. Ako nije relevantno, slobodno ignorirajte poruku."
  }
];

export const seedFollowUps: FollowUp[] = [
  {
    id: "fu_studio_forma_today",
    leadId: "lead_studio_forma",
    leadName: "Studio Forma",
    dueAt: at(12, 12),
    step: "first_follow_up",
    status: "open",
    notes: "Send first intro today",
    createdAt: at(9, 12),
    completedAt: null,
    cancelledAt: null
  },
  {
    id: "fu_adria_dental",
    leadId: "lead_adria_dental",
    leadName: "Adria Dental",
    dueAt: at(13),
    step: "first_follow_up",
    status: "open",
    notes: "Follow up after first contact",
    createdAt: at(10),
    completedAt: null,
    cancelledAt: null
  }
];

export const seedActivities: Activity[] = [
  {
    id: "activity_studio_forma_analysis",
    leadId: "lead_studio_forma",
    type: "analysis_created",
    description: "AI analysis created. Score set to 86.",
    createdAt: now
  },
  {
    id: "activity_adria_contacted",
    leadId: "lead_adria_dental",
    type: "status_changed",
    description: "Lead marked as contacted.",
    createdAt: at(10)
  }
];
