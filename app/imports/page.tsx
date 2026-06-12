"use client";

import * as React from "react";
import Link from "next/link";
import { Clipboard, Download, FileUp, Upload } from "lucide-react";
import { useLeadData } from "@/components/lead-data-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { csvTemplate } from "@/lib/constants";
import { parseLeadCsv } from "@/lib/csv";

export default function ImportsPage() {
  const { importLeads, leads, pendingAction } = useLeadData();
  const [csv, setCsv] = React.useState(csvTemplate);
  const [didImport, setDidImport] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const preview = React.useMemo(() => parseLeadCsv(csv, { existingLeads: leads }), [csv, leads]);
  const canImport = preview.importableRows.length > 0 && pendingAction !== "import";

  async function importRows() {
    if (!canImport) {
      return;
    }
    await importLeads(preview.importableRows);
    setDidImport(true);
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setCsv(await file.text());
    setDidImport(false);
    event.target.value = "";
  }

  function downloadTemplate() {
    const blob = new Blob([csvTemplate], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "deweb-leads-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto grid max-w-7xl gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-normal text-ink">Imports</h1>
          <p className="mt-1 text-sm text-muted">Upload or paste CSV leads, review issues, then import clean rows.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileInputRef} className="hidden" type="file" accept=".csv,text/csv" onChange={handleFileChange} />
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            <FileUp className="h-4 w-4" />
            Upload CSV
          </Button>
          <Button variant="secondary" onClick={downloadTemplate}>
            <Download className="h-4 w-4" />
            Template
          </Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Panel>
          <PanelHeader
            title="CSV input"
            subtitle={`${preview.delimiter === ";" ? "Semicolon" : "Comma"} delimiter detected`}
            action={
              <Button variant="ghost" size="sm" onClick={() => setCsv(csvTemplate)}>
                <Clipboard className="h-4 w-4" />
                Use template
              </Button>
            }
          />
          <div className="grid gap-4 p-4">
            <Textarea value={csv} onChange={(event) => setCsv(event.target.value)} className="min-h-80 font-mono text-xs" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Badge className="bg-slate-100 text-slate-700">{preview.summary.totalRows} rows</Badge>
                <Badge className="bg-green-50 text-success">{preview.summary.importableRows} importable</Badge>
                <Badge className="bg-amber-50 text-warning">{preview.summary.duplicateRows} duplicates</Badge>
                <Badge className="bg-red-50 text-danger">{preview.summary.errorRows} errors</Badge>
              </div>
              <Button onClick={importRows} disabled={!canImport}>
                <Upload className="h-4 w-4" />
                {pendingAction === "import" ? "Importing..." : "Import clean rows"}
              </Button>
            </div>
            {didImport ? (
              <div className="rounded-md border border-green-200 bg-green-50 p-3">
                <p className="text-sm font-medium text-success">
                  Imported {preview.importableRows.length} clean leads. Skipped {preview.summary.duplicateRows} duplicates and {preview.summary.errorRows} invalid rows.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href="/leads">
                    <Button variant="secondary" size="sm">View imported leads</Button>
                  </Link>
                  <Link href="/today">
                    <Button size="sm">Go to Today</Button>
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </Panel>

        <div className="grid content-start gap-5">
          <Panel>
            <PanelHeader title="Header mapping" subtitle="Aliases are accepted automatically" />
            <div className="grid gap-2 p-3 text-sm">
              {Object.entries(preview.mappedHeaders).map(([header, mapped]) => (
                <div key={header} className="flex items-center justify-between gap-3 rounded-md border border-line bg-white px-3 py-2">
                  <span className="truncate text-ink">{header}</span>
                  <Badge className={mapped ? "bg-blue-50 text-accent" : "bg-slate-100 text-muted"}>{mapped ?? "Ignored"}</Badge>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Validation" subtitle="Bad or duplicate rows will not import" />
            <div className="grid max-h-[420px] gap-2 overflow-y-auto p-3 thin-scrollbar">
              {preview.errors.map((error) => (
                <div key={`error-${error.row}-${error.field}`} className="rounded-md border border-red-200 bg-red-50 p-3">
                  <p className="text-sm font-medium text-danger">Row {error.row}</p>
                  <p className="mt-1 text-sm text-danger">{error.message}</p>
                </div>
              ))}
              {preview.duplicates.map((duplicate) => (
                <div key={`duplicate-${duplicate.row}`} className="rounded-md border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm font-medium text-warning">Row {duplicate.row}: {duplicate.companyName}</p>
                  <p className="mt-1 text-sm text-warning">Duplicate by {duplicate.reasons.join(", ")}.</p>
                </div>
              ))}
              {preview.warnings.map((warning) => (
                <div key={`warning-${warning.row}-${warning.field}`} className="rounded-md border border-line bg-slate-50 p-3">
                  <p className="text-sm font-medium text-ink">Row {warning.row}</p>
                  <p className="mt-1 text-sm text-muted">{warning.message}</p>
                </div>
              ))}
              {preview.errors.length + preview.duplicates.length + preview.warnings.length === 0 ? (
                <p className="px-2 py-8 text-center text-sm text-muted">No issues found.</p>
              ) : null}
            </div>
          </Panel>
        </div>
      </div>

      <Panel>
        <PanelHeader title="Preview" subtitle={`${preview.importableRows.length} clean rows ready`} />
        <div className="overflow-x-auto thin-scrollbar">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-normal text-muted">
              <tr>
                <th className="px-4 py-3">Row</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Industry</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Import status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {preview.rows.map((lead) => (
                <tr key={lead.id} className="bg-white">
                  <td className="px-4 py-3 text-muted">{lead.rowNumber}</td>
                  <td className="px-4 py-3 font-medium text-ink">{lead.companyName}</td>
                  <td className="px-4 py-3 text-muted">{lead.industry || "-"}</td>
                  <td className="px-4 py-3 text-muted">{lead.city || "-"}</td>
                  <td className="px-4 py-3 text-muted">{lead.publicEmail || lead.publicPhone || lead.website || "-"}</td>
                  <td className="px-4 py-3">
                    {lead.isDuplicate ? (
                      <Badge className="bg-amber-50 text-warning">Duplicate</Badge>
                    ) : lead.warnings.length ? (
                      <Badge className="bg-slate-100 text-muted">Warning</Badge>
                    ) : (
                      <Badge className="bg-green-50 text-success">Ready</Badge>
                    )}
                  </td>
                </tr>
              ))}
              {preview.rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted">
                    No valid rows to preview.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
