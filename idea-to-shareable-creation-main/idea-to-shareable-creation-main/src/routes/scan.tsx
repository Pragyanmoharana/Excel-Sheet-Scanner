import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Info } from "lucide-react";
import { useMedGuard } from "@/lib/medguard-context";
import { UploadPanel } from "@/components/UploadPanel";

export const Route = createFileRoute("/scan")({
  head: () => ({
    meta: [
      { title: "Scan Excel | MedGuard – Medicine Expiry & Inventory Scanner" },
      {
        name: "description",
        content:
          "Upload and preview Excel or CSV medicine inventory files before running expiry and status checks.",
      },
      { property: "og:title", content: "Scan Excel | MedGuard – Medicine Expiry & Inventory Scanner" },
      {
        property: "og:description",
        content:
          "Upload and preview Excel or CSV medicine inventory files before running expiry and status checks.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ScanExcelPage,
});

const EXPECTED_COLUMNS = [
  { key: "name" as const, label: "Name" },
  { key: "manufacturer" as const, label: "Manufacturer Name" },
  { key: "packSize" as const, label: "Pack Size" },
  { key: "composition" as const, label: "Composition" },
  { key: "temperature" as const, label: "Temperature" },
  { key: "licenseNumber" as const, label: "License Number" },
  { key: "batchNumber" as const, label: "Batch Number" },
  { key: "expireDate" as const, label: "Expire Date" },
  { key: "status" as const, label: "Status" },
];

function ScanExcelPage() {
  const navigate = useNavigate();
  const { parsedFile, setParsedFile, runScan, clearAll } = useMedGuard();

  const handleScan = () => {
    const res = runScan();
    if (res) {
      void navigate({ to: "/" });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Scan Excel</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Upload an Excel (.xlsx, .xls) or CSV file to preview columns and run expiry detection
        </p>
      </header>

      <UploadPanel
        parsedFile={parsedFile}
        onFileParsed={setParsedFile}
        onScan={handleScan}
        onClear={clearAll}
      />

      {parsedFile && (
        <section className="rounded-xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Info className="h-4 w-4 text-primary" />
            <h2>Detected Column Mapping</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            MedGuard automatically matches common column name variations while preserving all
            original columns in the table and export.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {EXPECTED_COLUMNS.map(({ key, label }) => {
              const matched = parsedFile.columnMapping[key];
              return (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-foreground">{label}</span>
                  {matched ? (
                    <span className="inline-flex items-center gap-1 font-mono text-status-green">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {matched}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Not detected</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}