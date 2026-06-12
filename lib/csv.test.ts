import { describe, expect, it } from "vitest";
import { parseLeadCsv } from "./csv";

describe("CSV import", () => {
  it("previews valid rows and creates new medium-priority leads", () => {
    const csv = [
      "companyName,industry,city,website,publicEmail,sourceUrl,notes",
      "Acme Dental,Healthcare,Zagreb,https://acme.example,hi@acme.example,https://source.example,Needs website refresh"
    ].join("\n");

    const now = Date.UTC(2026, 5, 12, 10, 0, 0);
    const result = parseLeadCsv(csv, now);

    expect(result.errors).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      companyName: "Acme Dental",
      status: "new",
      priority: "medium",
      leadScore: null,
      createdAt: now,
      updatedAt: now
    });
  });

  it("maps common header aliases and auto-detects semicolon CSV files", () => {
    const csv = [
      "Company;Industry;City;Email;Phone;Website;LinkedIn;Notes",
      "Acme Dental;Healthcare;Zagreb;hi@acme.example;+385 1 123 456;https://acme.example;https://linkedin.com/company/acme;Weak booking path"
    ].join("\n");

    const now = Date.UTC(2026, 5, 12, 10, 0, 0);
    const result = parseLeadCsv(csv, { now });

    expect(result.delimiter).toBe(";");
    expect(result.errors).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      companyName: "Acme Dental",
      publicEmail: "hi@acme.example",
      publicPhone: "+385 1 123 456",
      website: "https://acme.example",
      linkedinUrl: "https://linkedin.com/company/acme",
      notes: "Weak booking path",
      createdAt: now
    });
  });

  it("flags duplicate rows from existing leads and inside the same CSV", () => {
    const csv = [
      "companyName,website,publicEmail",
      "Acme Dental,https://acme.example,hi@acme.example",
      "Beta Clinic,https://beta.example,hello@beta.example",
      "Beta Clinic,https://beta.example,hello@beta.example"
    ].join("\n");

    const result = parseLeadCsv(csv, {
      now: Date.UTC(2026, 5, 12, 10, 0, 0),
      existingLeads: [
        {
          id: "lead_existing",
          companyName: "Acme Dental",
          publicEmail: "hi@acme.example",
          website: "https://acme.example",
          sourceUrl: ""
        }
      ]
    });

    expect(result.errors).toEqual([]);
    expect(result.summary).toMatchObject({
      totalRows: 3,
      validRows: 3,
      duplicateRows: 2,
      importableRows: 1
    });
    expect(result.duplicates.map((duplicate) => duplicate.row)).toEqual([2, 4]);
    expect(result.importableRows.map((lead) => lead.companyName)).toEqual(["Beta Clinic"]);
  });

  it("reports rows missing companyName without importing them", () => {
    const csv = ["companyName,industry,city", ",Hospitality,Split"].join("\n");

    const result = parseLeadCsv(csv, Date.UTC(2026, 5, 12, 10, 0, 0));

    expect(result.rows).toEqual([]);
    expect(result.errors).toEqual([
      {
        row: 2,
        field: "companyName",
        message: "Company name is required."
      }
    ]);
  });
});
