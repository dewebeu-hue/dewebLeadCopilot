import { defaultICPSettings, formatPriceRange } from "./sales";
import type { GeneratedMessage, ICPSettings, Lead, MessageChannel, MessageRiskLevel, MessageType } from "./types";

type DraftMessageInput = Pick<
  GeneratedMessage,
  "type" | "body" | "channel" | "subject" | "whyThisMessage" | "riskLevel" | "isFallback"
>;

type MessageValidationResult = {
  validMessages: DraftMessageInput[];
  rejectedMessages: Array<DraftMessageInput & { reasons: string[] }>;
  warnings: string[];
};

const forbiddenPatterns = [
  /revolucionar/i,
  /garantiramo/i,
  /300%/i,
  /najbolji na tr(?:ž|z)i(?:š|s)tu/i,
  /bez konkurencije/i,
  /hitno/i,
  /morate/i,
  /na(?:š|s) tim stru(?:č|c)njaka/i
];

const fakeClaimPatterns = [
  /razgovarali smo/i,
  /preporu(?:č|c)ili su vas/i,
  /rekli su mi da/i,
  /vidjeli smo da gubite/i
];

const croatianMarkers = [
  "pozdrav",
  "mogu",
  "ako",
  "nije",
  "kratko",
  "upite",
  "stranica",
  "obrazac",
  "firma",
  "želite",
  "zelite"
];

function looksCroatianEnough(body: string): boolean {
  const normalized = body.toLowerCase();
  const markerCount = croatianMarkers.filter((marker) => normalized.includes(marker)).length;
  return markerCount >= 2 || /[čćžšđ]/i.test(body);
}

function reasonsForMessage(message: DraftMessageInput): string[] {
  const reasons: string[] = [];
  const body = message.body.trim();
  if (!body) {
    reasons.push("body is empty");
  }
  if (body.length > 900) {
    reasons.push("body is over 900 characters");
  }
  if (body && !looksCroatianEnough(body)) {
    reasons.push("message is not Croatian enough");
  }
  if (forbiddenPatterns.some((pattern) => pattern.test(body))) {
    reasons.push("message contains forbidden hype or pressure language");
  }
  if (fakeClaimPatterns.some((pattern) => pattern.test(body))) {
    reasons.push("message contains a likely fake claim");
  }
  return reasons;
}

export function validateGeneratedMessages(messages: DraftMessageInput[]): MessageValidationResult {
  const validMessages: DraftMessageInput[] = [];
  const rejectedMessages: Array<DraftMessageInput & { reasons: string[] }> = [];
  const warnings: string[] = [];

  for (const message of messages) {
    const reasons = reasonsForMessage(message);
    if (reasons.length) {
      rejectedMessages.push({ ...message, reasons });
      warnings.push(`${message.type}: ${reasons.join(", ")}`);
    } else {
      validMessages.push(message);
    }
  }

  return { validMessages, rejectedMessages, warnings };
}

function baseFallbackBody(lead: Lead, settings: ICPSettings, cta: string): string {
  const offer = lead.suggestedOffer || settings.preferredOffers[0] || "mini web stranica";
  const reason = lead.website
    ? "imate osnovni online kanal, ali upiti često bolje rade kada postoji vrlo jasan sljedeći korak"
    : "nisam našao jednostavnu web stranicu ili obrazac za upite u podacima koje imam";
  const optOut = settings.includeOptOutLine ? "\n\nAko nije relevantno, slobodno ignorirajte poruku." : "";

  return `Pozdrav,\n\njavljam se kratko iz deweba. Ja sam ${settings.founderName} i radim jednostavne web stranice, landing stranice i obrasce za upite za male firme.\n\nZa ${lead.companyName} bi možda imalo smisla složiti ${offer}, posebno jer ${reason}.\n\n${cta}${optOut}\n\nLijep pozdrav,\n${settings.founderName}`;
}

function fallbackMessage(
  type: MessageType,
  channel: MessageChannel,
  body: string,
  whyThisMessage: string,
  subject?: string
): DraftMessageInput {
  return {
    type,
    channel,
    subject,
    body: body.slice(0, 900),
    whyThisMessage,
    riskLevel: "low" satisfies MessageRiskLevel,
    isFallback: true
  };
}

export function generateFallbackMessages(
  lead: Lead,
  settings: ICPSettings = defaultICPSettings
): DraftMessageInput[] {
  const priceRange = formatPriceRange(settings.minEstimatedDealValue, settings.maxEstimatedDealValue);
  const offer = lead.suggestedOffer || settings.preferredOffers[0] || "mini web stranica";
  const cta = "Mogu vam poslati kratak primjer kako bi to izgledalo, bez obaveze.";

  return [
    fallbackMessage(
      "soft_intro",
      "email",
      baseFallbackBody(lead, settings, cta),
      "Neutralan prvi kontakt kada nema dovoljno podataka za jaču personalizaciju.",
      `Kratka ideja za ${lead.companyName}`
    ),
    fallbackMessage(
      "direct_offer",
      "email",
      `Pozdrav,\n\nja sam ${settings.founderName} iz deweba. Radim male web stranice i obrasce za upite u rasponu ${priceRange}.\n\nZa ${lead.companyName} bi mogao imati smisla jedan konkretan paket: ${offer}. Cilj bi bio da zainteresirana osoba lakše pošalje upit bez puno dopisivanja.\n\n${cta}${settings.includeOptOutLine ? "\n\nAko nije relevantno, slobodno ignorirajte poruku." : ""}`,
      "Jasnija ponuda za leadove s poznatom potrebom.",
      `Prijedlog za ${lead.companyName}`
    ),
    fallbackMessage(
      "follow_up",
      "email",
      `Pozdrav,\n\nsamo kratko pratim prethodnu poruku oko teme: ${offer}.\n\nAko želite, mogu složiti mini primjer na temelju vaših usluga. Ako nije trenutak, neću dalje gnjaviti.\n\nLijep pozdrav,\n${settings.founderName}`,
      "Kratak follow-up bez pritiska.",
      `Kratki follow-up`
    ),
    fallbackMessage(
      "phone_script",
      "phone",
      `Pozdrav, ovdje ${settings.founderName} iz deweba. Radim jednostavne web stranice i obrasce za upite za male firme. Zovem kratko jer mislim da bi za ${lead.companyName} možda imao smisla ${offer}. Mogu vam poslati kratak primjer na email ili poruku, bez obaveze. Kome bi bilo najbolje to poslati?`,
      "Telefonski skript s jednim jasnim ciljem: dobiti dozvolu za slanje primjera."
    ),
    fallbackMessage(
      "facebook_message",
      "facebook",
      `Pozdrav, ja sam ${settings.founderName} iz deweba. Radim male web stranice i obrasce za upite za lokalne firme. Za ${lead.companyName} bi možda imao smisla ${offer}. Mogu poslati kratak primjer kako bi to izgledalo, bez obaveze.`,
      "Kratka Facebook poruka bez tvrdnji koje nisu potvrđene."
    )
  ];
}
