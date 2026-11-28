import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FilterX,
  Search,
} from "lucide-react";
import {
  exportScannedToExcel,
  type DataIssueType,
  type ExpiryCategory,
  type ScanResult,
  type ScannedRecord,
  type StatusBadgeType,
} from "@/lib/medguard-scanner";

interface MedicineTableProps {
  scanResult: ScanResult;
  issueFilter: DataIssueType | "any" | null;
  onClearIssueFilter: () => void;
}

const PAGE_SIZE = 15;

function getBadgeStyle(badge: StatusBadgeType): string {
  switch (badge) {
    case "Inactive":
    case "Expired":
      return "bg-status-red-bg text-status-red border-status-red/25";
    case "Critical":
      return "bg-status-orange-bg text-status-orange border-status-orange/25";
    case "Expiring Soon":
      return "bg-status-yellow-bg text-status-yellow border-status-yellow/30";
    case "Valid":
      return "bg-status-green-bg text-status-green border-status-green/25";
    case "Invalid Date":
      return "bg-muted text-muted-foreground border-border";
  }
}

function getRowBackground(record: ScannedRecord): string {
  if (record.isInactive || record.expiryCategory === "expired") {
    return "bg-status-red-row hover:bg-status-red-bg/70";
  }
  if (record.expiryCategory === "critical") {
    return "bg-status-orange-row hover:bg-status-orange-bg/70";
  }
  if (record.expiryCategory === "expiring_soon") {
    return "bg-status-yellow-row hover:bg-status-yellow-bg/70";
  }
  return "bg-card hover:bg-muted/40";
}

export function MedicineTable({
  scanResult,
  issueFilter,
  onClearIssueFilter,
}: MedicineTableProps) {
  const [search, setSearch] = useState("");
  const [expiryFilter, setExpiryFilter] = useState<ExpiryCategory | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [sortDir, setSortDir] = useState<"none" | "asc" | "desc">("none");
  const [page, setPage] = useState(1);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scanResult.records.filter((rec) => {
      if (q) {
        const matchesName = rec.medicineName.toLowerCase().includes(q);
        const matchesBatch = rec.batchNumber.toLowerCase().includes(q);
        if (!matchesName && !matchesBatch) return false;
      }
      if (expiryFilter !== "all" && rec.expiryCategory !== expiryFilter) return false;
      if (statusFilter === "inactive" && !rec.isInactive) return false;
      if (statusFilter === "active" && rec.isInactive) return false;
      if (issueFilter === "any" && rec.issues.length === 0) return false;
      if (issueFilter && issueFilter !== "any" && !rec.issues.includes(issueFilter)) return false;
      return true;
    });

    if (sortDir === "none") return list;

    return [...list].sort((a, b) => {
      const ta = a.parsedExpireDate ? a.parsedExpireDate.getTime() : Number.POSITIVE_INFINITY;
      const tb = b.parsedExpireDate ? b.parsedExpireDate.getTime() : Number.POSITIVE_INFINITY;
      return sortDir === "asc" ? ta - tb : tb - ta;
    });
  }, [scanResult.records, search, expiryFilter, statusFilter, issueFilter, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRecords = filteredRecords.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const flaggedCount = useMemo(
    () => scanResult.records.filter((r) => r.isFlagged).length,
    [scanResult.records],
  );

  const hasActiveFilters =
    search.trim() !== "" ||
    expiryFilter !== "all" ||
    statusFilter !== "all" ||
    sortDir !== "none" ||
    issueFilter !== null;

  const clearFilters = () => {
    setSearch("");
    setExpiryFilter("all");
    setStatusFilter("all");
    setSortDir("none");
    setPage(1);
    onClearIssueFilter();
  };

  const cycleSort = () => {
    setPage(1);
    setSortDir((prev) => (prev === "none" ? "asc" : prev === "asc" ? "desc" : "none"));
  };

  return (
    <section className="rounded-xl border border-border bg-card shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search medicine name or batch..."
              aria-label="Search medicine name or batch number"
              className="w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>

          <select
            value={expiryFilter}
            onChange={(e) => {
              setExpiryFilter(e.target.value as ExpiryCategory | "all");
              setPage(1);
            }}
            aria-label="Filter by expiry status"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All Expiry Statuses</option>
            <option value="expired">Expired</option>
            <option value="critical">Critical (≤7 days)</option>
            <option value="expiring_soon">Expiring Soon (≤30 days)</option>
            <option value="valid">Valid (&gt;30 days)</option>
            <option value="invalid">Invalid / Missing Date</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "all" | "active" | "inactive");
              setPage(1);
            }}
            aria-label="Filter by active or inactive status"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <button
            type="button"
            onClick={cycleSort}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              sortDir !== "none"
                ? "border-primary bg-accent text-primary"
                : "border-input bg-background text-foreground hover:bg-accent"
            }`}
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>
              Expiry Date
              {sortDir === "asc" ? " ↑" : sortDir === "desc" ? " ↓" : ""}
            </span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <FilterX className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportScannedToExcel(scanResult, "flagged")}
            disabled={flaggedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-status-red" />
            Export Flagged ({flaggedCount})
          </button>
          <button
            type="button"
            onClick={() => exportScannedToExcel(scanResult, "all")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Download className="h-3.5 w-3.5" />
            Export Complete Excel
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">#</th>
              <th className="whitespace-nowrap px-4 py-3 font-semibold">Expiry Alert</th>
              {scanResult.headers.map((header) => (
                <th key={header} className="whitespace-nowrap px-4 py-3 font-semibold">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pageRecords.length === 0 ? (
              <tr>
                <td
                  colSpan={scanResult.headers.length + 2}
                  className="px-4 py-10 text-center text-sm text-muted-foreground"
                >
                  No medicine records match the current filters.
                </td>
              </tr>
            ) : (
              pageRecords.map((rec) => (
                <tr key={rec.rowIndex} className={`transition-colors ${getRowBackground(rec)}`}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                    {rec.rowIndex}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rec.badges.map((badge) => (
                        <span
                          key={badge}
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getBadgeStyle(badge)}`}
                        >
                          {badge}
                        </span>
                      ))}
                      {rec.daysRemaining !== null &&
                        (rec.expiryCategory === "critical" ||
                          rec.expiryCategory === "expiring_soon") && (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {rec.daysRemaining === 0 ? "today" : `${rec.daysRemaining}d`}
                          </span>
                        )}
                    </div>
                  </td>
                  {scanResult.headers.map((header) => (
                    <td
                      key={header}
                      className="max-w-[240px] truncate whitespace-nowrap px-4 py-3 text-foreground"
                      title={rec.original[header] || ""}
                    >
                      {rec.original[header] || <span className="text-muted-foreground/50">—</span>}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span>
          Showing{" "}
          <strong className="font-medium text-foreground">
            {filteredRecords.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}
          </strong>{" "}
          to{" "}
          <strong className="font-medium text-foreground">
            {Math.min(safePage * PAGE_SIZE, filteredRecords.length)}
          </strong>{" "}
          of{" "}
          <strong className="font-medium text-foreground">
            {filteredRecords.length.toLocaleString()}
          </strong>{" "}
          records
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="font-mono">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}