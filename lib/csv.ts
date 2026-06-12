import type { CsvDuplicate, CsvImportError, CsvImportWarning, Lead } from "./types";

const acceptedColumns = [
  "companyName",
  "industry",
  "city",
  "website",
  "facebookUrl",
  "instagramUrl",
  "linkedinUrl",
  "publicEmail",
  "publicPhone",
  "sourceUrl",
  "notes"
] as const;

type AcceptedColumn = (typeof acceptedColumns)[number];

type ExistingLead = Partial<Pick<Lead, "id" | "companyName" | "city" | "website" | "publicEmail" | "sourceUrl">>;

export type CsvParsedLead = Lead & {
  rowNumber: number;
  warnings: CsvImportWarning[];
  isDuplicate: boolean;
  duplicateReasons: string[];
  duplicateOfId?: string;
};

export type CsvResult = {
  rows: CsvParsedLead[];
  importableRows: CsvParsedLead[];
  errors: CsvImportError[];
  warnings: CsvImportWarning[];
  duplicates: CsvDuplicate[];
  delimiter: "," | ";";
  headers: string[];
  mappedHeaders: Record<string, AcceptedColumn | null>;
  summary: {
    totalRows: number;
    validRows: number;
    errorRows: number;
    warningRows: number;
    duplicateRows: number;
    importableRows: number;
  };
};

type CsvParseOptions = {
  now?: number;
  existingLeads?: ExistingLead[];
  allowDuplicates?: boolean;
};

const headerAliases: Record<AcceptedColumn, string[]> = {
  companyName: ["companyname", "company", "business", "businessname", "name", "naziv", "firma", "tvrtka"],
  industry: ["industry", "sector", "category", "djelatnost", "industrija"],
  city: ["city", "location", "place", "grad", "lokacija"],
  website: ["website", "web", "url", "site", "homepage", "stranica"],
  facebookUrl: ["facebookurl", "facebook", "fb", "facebookpage"],
  instagramUrl: ["instagramurl", "instagram", "ig"],
  linkedinUrl: ["linkedinurl", "linkedin", "li"],
  publicEmail: ["publicemail", "email", "e-mail", "mail", "kontaktemail", "kontakt"],
  publicPhone: ["publicphone", "phone", "telephone", "tel", "mob", "mobile", "telefon"],
  sourceUrl: ["sourceurl", "source", "sourcepage", "origin", "izvor", "urlizvora"],
  notes: ["notes", "note", "comment", "comments", "napomena", "biljeske"]
};

function normalizeHeader(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "");
}

function resolveOptions(optionsOrNow?: number | CsvParseOptions): Required<CsvParseOptions> {
  if (typeof optionsOrNow === "number") {
    return { now: optionsOrNow, existingLeads: [], allowDuplicates: false };
  }
  return {
    now: optionsOrNow?.now ?? Date.now(),
    existingLeads: optionsOrNow?.existingLeads ?? [],
    allowDuplicates: optionsOrNow?.allowDuplicates ?? false
  };
}

function detectDelimiter(headerLine: string): "," | ";" {
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semicolonCount = (headerLine.match(/;/g) ?? []).length;
  return semicolonCount > commaCount ? ";" : ",";
}

function parseCsvLine(line: string, delimiter: "," | ";"): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === "\"" && inQuotes && next === "\"") {
      current += "\"";
      index += 1;
      continue;
    }

    if (char === "\"") {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === delimiter && !inQuotes) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current.trim());
  return values;
}

function createId(prefix: string, seed: string): string {
  return `${prefix}_${seed.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function mapHeader(header: string): AcceptedColumn | null {
  const normalized = normalizeHeader(header);
  const direct = acceptedColumns.find((column) => normalizeHeader(column) === normalized);
  if (direct) {
    return direct;
  }
  return acceptedColumns.find((column) => headerAliases[column].includes(normalized)) ?? null;
}

function normalizeText(value?: string): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeUrl(value?: string): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "");
}

function duplicateKeys(record: ExistingLead): Array<{ key: string; reason: string }> {
  const keys: Array<{ key: string; reason: string }> = [];
  const email = normalizeText(record.publicEmail);
  const website = normalizeUrl(record.website);
  const sourceUrl = normalizeUrl(record.sourceUrl);
  const company = normalizeText(record.companyName);
  const city = normalizeText(record.city);

  if (email) keys.push({ key: `email:${email}`, reason: "email" });
  if (website) keys.push({ key: `website:${website}`, reason: "website" });
  if (sourceUrl) keys.push({ key: `source:${sourceUrl}`, reason: "source URL" });
  if (company) keys.push({ key: `company:${company}:${city}`, reason: city ? "company and city" : "company name" });

  return keys;
}

function hasContactPath(lead: Lead): boolean {
  return Boolean(lead.publicEmail || lead.publicPhone || lead.website || lead.facebookUrl || lead.instagramUrl || lead.linkedinUrl);
}

export function parseLeadCsv(csvText: string, optionsOrNow?: number | CsvParseOptions): CsvResult {
  const options = resolveOptions(optionsOrNow);
  const rawLines = csvText.split(/\r?\n/);
  const headerLineIndex = rawLines.findIndex((line) => line.trim());
  const empty: CsvResult = {
    rows: [],
    importableRows: [],
    errors: [],
    warnings: [],
    duplicates: [],
    delimiter: ",",
    headers: [],
    mappedHeaders: {},
    summary: {
      totalRows: 0,
      validRows: 0,
      errorRows: 0,
      warningRows: 0,
      duplicateRows: 0,
      importableRows: 0
    }
  };

  if (headerLineIndex === -1) {
    return empty;
  }

  const delimiter = detectDelimiter(rawLines[headerLineIndex]);
  const headers = parseCsvLine(rawLines[headerLineIndex], delimiter);
  const mappedHeaderList = headers.map(mapHeader);
  const mappedHeaders = headers.reduce<Record<string, AcceptedColumn | null>>((accumulator, header, index) => {
    accumulator[header] = mappedHeaderList[index];
    return accumulator;
  }, {});
  const existingKeyMap = new Map<string, { id?: string; reason: string; row?: number }>();
  const seenKeyMap = new Map<string, { id?: string; reason: string; row?: number }>();

  options.existingLeads.forEach((lead) => {
    duplicateKeys(lead).forEach(({ key, reason }) => {
      existingKeyMap.set(key, { id: lead.id, reason });
    });
  });

  const rows: CsvParsedLead[] = [];
  const errors: CsvImportError[] = [];
  const warnings: CsvImportWarning[] = [];
  const duplicates: CsvDuplicate[] = [];
  let totalRows = 0;
  const errorRows = new Set<number>();
  const warningRows = new Set<number>();

  rawLines.slice(headerLineIndex + 1).forEach((line, index) => {
    if (!line.trim()) {
      return;
    }

    totalRows += 1;
    const rowNumber = headerLineIndex + index + 2;
    const values = parseCsvLine(line, delimiter);
    const record = acceptedColumns.reduce<Record<AcceptedColumn, string>>((accumulator, column) => {
      accumulator[column] = "";
      return accumulator;
    }, {} as Record<AcceptedColumn, string>);

    mappedHeaderList.forEach((column, headerIndex) => {
      if (column) {
        record[column] = values[headerIndex]?.trim() ?? "";
      }
    });

    if (!record.companyName.trim()) {
      errors.push({
        row: rowNumber,
        field: "companyName",
        message: "Company name is required."
      });
      errorRows.add(rowNumber);
      return;
    }

    const lead: CsvParsedLead = {
      id: createId("lead", `${record.companyName}_${rowNumber}`),
      companyName: record.companyName,
      industry: record.industry,
      city: record.city,
      website: record.website,
      facebookUrl: record.facebookUrl,
      instagramUrl: record.instagramUrl,
      linkedinUrl: record.linkedinUrl,
      publicEmail: record.publicEmail,
      publicPhone: record.publicPhone,
      source: "CSV import",
      sourceUrl: record.sourceUrl,
      status: "new",
      priority: "medium",
      leadScore: null,
      observedProblem: "",
      suggestedOffer: "",
      estimatedValue: null,
      lastContactedAt: null,
      nextFollowUpAt: null,
      notes: record.notes,
      doNotContact: false,
      createdAt: options.now,
      updatedAt: options.now,
      rowNumber,
      warnings: [],
      isDuplicate: false,
      duplicateReasons: []
    };

    if (!hasContactPath(lead)) {
      const warning = {
        row: rowNumber,
        field: "publicEmail",
        message: "No contact path found. Add email, phone, website, or social URL before outreach."
      };
      lead.warnings.push(warning);
      warnings.push(warning);
      warningRows.add(rowNumber);
    }

    const duplicateMatches = duplicateKeys(lead)
      .map(({ key, reason }) => {
        const existing = existingKeyMap.get(key);
        const seen = seenKeyMap.get(key);
        if (existing) {
          return { reason, duplicateOfId: existing.id };
        }
        if (seen) {
          return { reason: `${reason} already appears on row ${seen.row}` };
        }
        return null;
      })
      .filter(Boolean) as Array<{ reason: string; duplicateOfId?: string }>;

    if (duplicateMatches.length) {
      lead.isDuplicate = true;
      lead.duplicateReasons = Array.from(new Set(duplicateMatches.map((match) => match.reason)));
      lead.duplicateOfId = duplicateMatches.find((match) => match.duplicateOfId)?.duplicateOfId;
      duplicates.push({
        row: rowNumber,
        companyName: lead.companyName,
        duplicateOfId: lead.duplicateOfId,
        reasons: lead.duplicateReasons
      });
    }

    duplicateKeys(lead).forEach(({ key, reason }) => {
      if (!seenKeyMap.has(key)) {
        seenKeyMap.set(key, { id: lead.id, reason, row: rowNumber });
      }
    });

    rows.push(lead);
  });

  const importableRows = options.allowDuplicates ? rows : rows.filter((row) => !row.isDuplicate);

  return {
    rows,
    importableRows,
    errors,
    warnings,
    duplicates,
    delimiter,
    headers,
    mappedHeaders,
    summary: {
      totalRows,
      validRows: rows.length,
      errorRows: errorRows.size,
      warningRows: warningRows.size,
      duplicateRows: duplicates.length,
      importableRows: importableRows.length
    }
  };
}
