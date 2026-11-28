import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { DataIssueSummary, DataIssueType } from "@/lib/medguard-scanner";

interface DataIssuesPanelProps {
  issues: DataIssueSummary;
  activeIssueFilter: DataIssueType | "any" | null;
  onSelectIssue: (issue: DataIssueType | "any" | null) => void;
}

const ISSUE_ITEMS: { key: DataIssueType; label: string; countKey: keyof DataIssueSummary }[] = [
  { key: "duplicate_batch", label: "Duplicate Batches", countKey: "duplicateBatch" },
  { key: "missing_batch", label: "Missing Batch No.", countKey: "missingBatch" },
  { key: "missing_license", label: "Missing License No.", countKey: "missingLicense" },
  { key: "missing_name", label: "Missing Name", countKey: "missingName" },
  { key: "invalid_date", label: "Invalid / Missing Expiry", countKey: "invalidDate" },
];

export function DataIssuesPanel({
  issues,
  activeIssueFilter,
  onSelectIssue,
}: DataIssuesPanelProps) {
  const hasIssues = issues.totalAffectedRows > 0;

  return (
    <section className="rounded-xl border border-border bg-card px-5 py-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {hasIssues ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-status-orange" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-status-green" />
          )}
          <h2 className="text-sm font-semibold text-foreground">Data Quality Check</h2>
          <span className="text-xs text-muted-foreground">
            {hasIssues
              ? `${issues.totalAffectedRows.toLocaleString()} affected record${issues.totalAffectedRows === 1 ? "" : "s"}`
              : "No data quality issues detected"}
          </span>
        </div>

        {hasIssues && (
          <button
            type="button"
            onClick={() => onSelectIssue(activeIssueFilter === "any" ? null : "any")}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              activeIssueFilter === "any"
                ? "bg-primary text-primary-foreground"
                : "border border-input bg-background text-foreground hover:bg-accent"
            }`}
          >
            {activeIssueFilter === "any" ? "Showing Affected Records" : "View Affected Records"}
          </button>
        )}
      </div>

      {hasIssues && (
        <div className="mt-3 flex flex-wrap gap-2">
          {ISSUE_ITEMS.map(({ key, label, countKey }) => {
            const count = issues[countKey];
            if (count === 0) return null;
            const isActive = activeIssueFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectIssue(isActive ? null : key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-muted/50 text-foreground hover:bg-accent"
                }`}
              >
                <span>{label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                    isActive
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-status-orange-bg text-status-orange"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}