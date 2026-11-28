import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FileSpreadsheet, RotateCcw, Upload } from "lucide-react";
import { useMedGuard } from "@/lib/medguard-context";
import type { DataIssueType } from "@/lib/medguard-scanner";
import { UploadPanel } from "@/components/UploadPanel";
import { SummaryCards } from "@/components/SummaryCards";
import { DataIssuesPanel } from "@/components/DataIssuesPanel";
import { MedicineTable } from "@/components/MedicineTable";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard | MedGuard – Medicine Expiry & Inventory Scanner" },
      {
        name: "description",
        content:
          "Upload Excel or CSV medicine inventory files to scan for expired, inactive, and soon-to-expire stock locally in your browser.",
      },
      { property: "og:title", content: "Dashboard | MedGuard – Medicine Expiry & Inventory Scanner" },
      {
        property: "og:description",
        content:
          "Upload Excel or CSV medicine inventory files to scan for expired, inactive, and soon-to-expire stock locally in your browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { parsedFile, scanResult, setParsedFile, runScan, clearAll } = useMedGuard();
  const [issueFilter, setIssueFilter] = useState<DataIssueType | "any" | null>(null);
  const [showUploader, setShowUploader] = useState(false);

  const handleScan = () => {
    runScan();
    setIssueFilter(null);
    setShowUploader(false);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">MedGuard</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Medicine Expiry &amp; Inventory Scanner
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {scanResult && (
            <>
              <button
                type="button"
                onClick={() => setShowUploader((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
              >
                <Upload className="h-4 w-4" />
                {showUploader ? "Hide Upload" : "Upload New File"}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAll();
                  setIssueFilter(null);
                  setShowUploader(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </>
          )}
          {!scanResult && (
            <Link
              to="/scan"
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm font-medium text-foreground shadow-2xs transition-colors hover:bg-accent"
            >
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              Open Scan Excel
            </Link>
          )}
        </div>
      </header>

      {/* Upload Panel when not yet scanned or toggled */}
      {(!scanResult || showUploader) && (
        <div className="space-y-4">
          {!scanResult && (
            <div className="rounded-xl border border-border bg-card px-6 py-5 shadow-xs">
              <h2 className="text-base font-semibold text-foreground">
                Scan your medicine inventory in seconds
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Upload an Excel (.xlsx, .xls) or CSV file below, preview the detected records,
                and click <strong className="font-medium text-foreground">Scan Medicines</strong>{" "}
                to flag inactive, expired, and soon-to-expire stock. All processing happens
                locally in your browser.
              </p>
            </div>
          )}
          <UploadPanel
            parsedFile={parsedFile}
            onFileParsed={setParsedFile}
            onScan={handleScan}
            onClear={clearAll}
            compact={Boolean(scanResult)}
          />
        </div>
      )}

      {/* Scanned Dashboard */}
      {scanResult && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Active file:{" "}
              <strong className="font-medium text-foreground">{scanResult.fileName}</strong>
            </span>
            <span>
              Scanned on {scanResult.scannedAt.toLocaleDateString()} at{" "}
              {scanResult.scannedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>

          <SummaryCards summary={scanResult.summary} />

          <DataIssuesPanel
            issues={scanResult.dataIssues}
            activeIssueFilter={issueFilter}
            onSelectIssue={setIssueFilter}
          />

          <MedicineTable
            scanResult={scanResult}
            issueFilter={issueFilter}
            onClearIssueFilter={() => setIssueFilter(null)}
          />
        </div>
      )}
    </div>
  );
}
