import { generateFallbackMessages, validateGeneratedMessages } from "./message-quality";
import {
  calculateFitFromScore,
  calculatePriorityFromScore,
  clampLeadScore,
  defaultICPSettings,
  formatPriceRange,
  hasContactPath
} from "./sales";
import type { GeneratedMessage, ICPSettings, Lead, LeadAnalysis, MessageType, ScoreBreakdown } from "./types";

function matcherFor(values: string[]) {
  return new RegExp(values.map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i");
}

function scoreBreakdownFromLead(lead: Lead, settings: ICPSettings): ScoreBreakdown {
  const blocked = matcherFor(settings.blockedIndustries).test(`${lead.industry} ${lead.notes}`);
  if (blocked || lead.doNotContact || lead.status === "do_not_contact") {
    return { businessFit: 0, visibleNeed: 4, reachability: hasContactPath(lead) ? 8 : 0, dealPotential: 2, timing: 1 };
  }

  const hasSocial = Boolean(lead.facebookUrl || lead.instagramUrl || lead.linkedinUrl);
  const businessFit = matcherFor(settings.targetIndustries).test(`${lead.industry} ${lead.notes}`) ? 23 : lead.industry ? 15 : 9;
  const visibleNeed = !lead.website ? 22 : lead.notes.length > 20 ? 17 : hasSocial && !lead.sourceUrl ? 12 : 8;
  const reachability = lead.publicEmail || lead.publicPhone ? 18 : hasSocial || lead.website ? 12 : 3;
  const dealPotential = lead.estimatedValue
    ? lead.estimatedValue >= 699
      ? 17
      : 11
    : lead.industry.match(/b2b|servisi|apartmani|prijevoz|logistics|health/i)
      ? 14
      : 9;
  const timing = !lead.website || lead.notes.length > 20 ? 8 : 5;

  return { businessFit, visibleNeed, reachability, dealPotential, timing };
}

function missingInfoForLead(lead: Lead): string[] {
  return [
    !lead.website ? "web stranica" : "",
    !lead.publicEmail ? "javna email adresa" : "",
    !lead.publicPhone ? "javni telefon" : "",
    !lead.facebookUrl && !lead.instagramUrl && !lead.linkedinUrl ? "barem jedan društveni kanal" : "",
    !lead.notes ? "kratka bilješka o potrebi ili kontekstu" : ""
  ].filter(Boolean);
}

function hooksForLead(lead: Lead): string[] {
  return [
    lead.website ? `spomenuti postojeću web stranicu: ${lead.website}` : "iskreno reći da web stranica nije navedena",
    lead.industry ? `povezati ponudu s industrijom: ${lead.industry}` : "",
    lead.city ? `po potrebi spomenuti lokalni kontekst: ${lead.city}` : "",
    lead.notes ? lead.notes : ""
  ].filter(Boolean);
}

export function createLocalAnalysis(lead: Lead, now = Date.now()): LeadAnalysis {
  return createLocalAnalysisWithSettings(lead, defaultICPSettings, now);
}

export function createLocalAnalysisWithSettings(lead: Lead, settings: ICPSettings, now = Date.now()): LeadAnalysis {
  const scoreBreakdown = scoreBreakdownFromLead(lead, settings);
  const rawScore =
    scoreBreakdown.businessFit +
    scoreBreakdown.visibleNeed +
    scoreBreakdown.reachability +
    scoreBreakdown.dealPotential +
    scoreBreakdown.timing;
  const leadScore = clampLeadScore(rawScore);
  const fit = calculateFitFromScore(leadScore);
  const missingInfo = missingInfoForLead(lead);
  const dataConfidence = clampLeadScore(100 - missingInfo.length * 12);
  const channel = lead.publicEmail
    ? "email"
    : lead.publicPhone
      ? "phone"
      : lead.linkedinUrl
        ? "linkedin"
        : lead.facebookUrl
          ? "facebook"
          : "email";
  const offer = lead.industry.toLowerCase().includes("apart")
    ? "landing stranica za direktne upite i jednostavan obrazac za rezervacije"
    : lead.industry.toLowerCase().includes("serv")
      ? "mini web stranica s obrascem za upite"
      : lead.website
        ? "kratka landing stranica ili bolji obrazac za upite"
        : "mini web stranica s jasnim upitnikom";

  return {
    id: `analysis_${lead.id}_${now}`,
    leadId: lead.id,
    leadScore,
    fit,
    mainProblem: lead.website
      ? "Postoji online trag, ali nije jasno vodi li posjetitelja brzo do upita ili rezervacije."
      : "U dostupnim podacima nema jasne web stranice ili obrasca za upite, pa je digitalni put vjerojatno previše ručan.",
    whyNow:
      dataConfidence >= 70
        ? "Ima dovoljno podataka za kratak i pošten prvi kontakt bez izmišljanja detalja."
        : "Podataka je malo, pa prvo treba poslati općenitiji prijedlog ili dopuniti istraživanje.",
    suggestedOffer: offer,
    offerPriceRange: formatPriceRange(settings.minEstimatedDealValue, settings.maxEstimatedDealValue),
    bestChannel: channel,
    openingAngle: lead.website
      ? "Kratko spomenuti postojeći online kanal i ponuditi konkretan primjer jednostavnijeg puta do upita."
      : "Biti iskren da web nije naveden i ponuditi mali primjer mini stranice ili obrasca.",
    risks: missingInfo.length
      ? ["Podaci su djelomični", "Poruka mora ostati oprezna i bez tvrdnji koje nisu potvrđene"]
      : ["Ne zvučati kao generička marketinška poruka"],
    nextStep:
      calculatePriorityFromScore(leadScore) === "high"
        ? "Generirati soft intro i kontaktirati ručno danas."
        : "Dopuniti jedan kontaktni ili kontekstualni podatak prije slanja.",
    dataConfidence,
    scoreBreakdown,
    missingInfo,
    personalizationHooks: hooksForLead(lead),
    recommendedFirstAction:
      dataConfidence < 50 ? "Prvo dopuniti istraživanje i pronaći bolji kontakt." : "Poslati kratku hrvatsku poruku s jednim jasnim CTA.",
    badFitReason: fit === "bad" ? "Lead nema dovoljno signala ili je izvan trenutnog ICP-a." : undefined,
    suggestedPackage: {
      name: offer,
      description: "Mali, brzo isporučiv paket za prve upite i jasniji digitalni sljedeći korak.",
      estimatedPriceRange: formatPriceRange(settings.minEstimatedDealValue, settings.maxEstimatedDealValue),
      deliveryEstimate: "3-10 radnih dana"
    },
    createdAt: now
  };
}

const messageLabels: Record<MessageType, string> = {
  soft_intro: "Soft intro",
  direct_offer: "Direct offer",
  follow_up: "Follow-up",
  phone_script: "Phone script",
  facebook_message: "Facebook message"
};

export function createLocalMessages(lead: Lead, now = Date.now()): GeneratedMessage[] {
  return createLocalMessagesWithSettings(lead, defaultICPSettings, now);
}

export function createLocalMessagesWithSettings(lead: Lead, settings: ICPSettings, now = Date.now()): GeneratedMessage[] {
  const fallbackDrafts = generateFallbackMessages(lead, settings);
  const validation = validateGeneratedMessages(fallbackDrafts);

  return validation.validMessages.map((message) => ({
    id: `message_${lead.id}_${message.type}_${now}`,
    leadId: lead.id,
    type: message.type,
    channel: message.channel,
    subject: message.subject,
    body: message.body,
    whyThisMessage: message.whyThisMessage,
    riskLevel: message.riskLevel,
    isFallback: message.isFallback,
    validationWarnings: validation.warnings,
    status: "draft",
    createdAt: now,
    copiedAt: null,
    sentManuallyAt: null
  }));
}

export function getMessageTypeLabel(type: MessageType): string {
  return messageLabels[type];
}
