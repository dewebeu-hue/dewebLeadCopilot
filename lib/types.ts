export type LeadStatus =
  | "new"
  | "research"
  | "ready_to_contact"
  | "contacted"
  | "replied"
  | "proposal_sent"
  | "won"
  | "lost"
  | "do_not_contact";

export type LeadPriority = "low" | "medium" | "high";
export type LeadFit = "bad" | "okay" | "good" | "excellent";
export type MessageType = "soft_intro" | "direct_offer" | "follow_up" | "phone_script" | "facebook_message";
export type MessageChannel = "email" | "phone" | "whatsapp" | "facebook" | "linkedin";
export type MessageStatus = "draft" | "copied" | "sent_manually";
export type MessageRiskLevel = "low" | "medium" | "high";
export type FollowUpStatus = "open" | "completed" | "cancelled";
export type FollowUpStep =
  | "first_follow_up"
  | "second_follow_up"
  | "proposal_follow_up"
  | "custom_follow_up"
  | "no_response_review"
  | "manual";

export type ScoreBreakdown = {
  businessFit: number;
  visibleNeed: number;
  reachability: number;
  dealPotential: number;
  timing: number;
};

export type SuggestedPackage = {
  name: string;
  description: string;
  estimatedPriceRange: string;
  deliveryEstimate: string;
};

export type ICPSettings = {
  targetIndustries: string[];
  targetCities: string[];
  preferredOffers: string[];
  blockedIndustries: string[];
  defaultTone: string;
  defaultLanguage: "hr" | "en";
  minEstimatedDealValue: number;
  maxEstimatedDealValue: number;
  includeOptOutLine: boolean;
  founderName: string;
  companyName: string;
  companyDescription: string;
};

export type Lead = {
  id: string;
  companyName: string;
  industry: string;
  city: string;
  website: string;
  facebookUrl: string;
  instagramUrl: string;
  linkedinUrl: string;
  publicEmail: string;
  publicPhone: string;
  source: string;
  sourceUrl: string;
  status: LeadStatus;
  priority: LeadPriority;
  leadScore: number | null;
  observedProblem: string;
  suggestedOffer: string;
  estimatedValue: number | null;
  lastContactedAt: number | null;
  nextFollowUpAt: number | null;
  notes: string;
  doNotContact: boolean;
  createdAt: number;
  updatedAt: number;
};

export type LeadAnalysis = {
  id: string;
  leadId: string;
  leadScore: number;
  fit: LeadFit;
  mainProblem: string;
  whyNow: string;
  suggestedOffer: string;
  offerPriceRange: string;
  bestChannel: "email" | "phone" | "whatsapp" | "facebook" | "linkedin";
  openingAngle: string;
  risks: string[];
  nextStep: string;
  dataConfidence?: number;
  scoreBreakdown?: ScoreBreakdown;
  missingInfo?: string[];
  personalizationHooks?: string[];
  recommendedFirstAction?: string;
  badFitReason?: string;
  suggestedPackage?: SuggestedPackage;
  createdAt: number;
};

export type GeneratedMessage = {
  id: string;
  leadId: string;
  type: MessageType;
  channel?: MessageChannel;
  subject?: string;
  body: string;
  whyThisMessage?: string;
  riskLevel?: MessageRiskLevel;
  isFallback?: boolean;
  validationWarnings?: string[];
  status: MessageStatus;
  createdAt: number;
  copiedAt: number | null;
  sentManuallyAt: number | null;
};

export type Activity = {
  id: string;
  leadId: string;
  type:
    | "created"
    | "status_changed"
    | "analysis_created"
    | "analysis_failed"
    | "message_generated"
    | "message_copied"
    | "message_sent"
    | "fallback_message_generated"
    | "follow_up_created"
    | "follow_up_rescheduled"
    | "follow_up_cancelled"
    | "follow_up_done"
    | "note";
  description: string;
  createdAt: number;
};

export type FollowUp = {
  id: string;
  leadId: string;
  leadName: string;
  dueAt: number;
  step: FollowUpStep;
  status: FollowUpStatus;
  notes: string;
  createdAt: number;
  completedAt: number | null;
  cancelledAt: number | null;
};

export type DashboardMetrics = {
  totalLeads: number;
  readyToContact: number;
  contacted: number;
  replies: number;
  proposalsSent: number;
  won: number;
  todaysFollowUps: number;
};

export type CsvImportError = {
  row: number;
  field: string;
  message: string;
};

export type CsvImportWarning = {
  row: number;
  field: string;
  message: string;
};

export type CsvDuplicate = {
  row: number;
  companyName: string;
  duplicateOfId?: string;
  reasons: string[];
};

export type LeadDraft = Omit<Lead, "id" | "createdAt" | "updatedAt">;
