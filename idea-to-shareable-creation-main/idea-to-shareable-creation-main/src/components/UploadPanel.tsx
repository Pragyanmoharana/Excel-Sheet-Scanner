import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { AlertTriangle, FileSpreadsheet, ScanSearch, Upload, X } from "lucide-react";
import { parseSpreadsheetFile, type ParsedSpreadsheet } from "@/lib/medguard-scanner";

interface UploadPanelProps {
  parsedFile: ParsedSpreadsheet | null;
  onFileParsed: (parsed: ParsedSpreadsheet) => void;
  onScan: () => void;
  onClear?: () => void;
  compact?: boolean;
}

const ACCEPTED_EXTENSIONS = [".xlsx", ".xls", ".csv"];

export function UploadPanel({
  parsedFile,
  onFileParsed,
  onScan,
  onClear,
  compact = false,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      setError("Unsupported file format. Please upload an .xlsx, .xls, or .csv file.");
      return;
    }
    setError(null);
    setIsParsing(true);
    try {
      const parsed = await parseSpreadsheetFile(file);
      onFileParsed(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read the uploaded file.");
    } finally {
      setIsParsing(false);
    }
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
    e.target.value = "";
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const previewRows = parsedFile ? parsedFile.rows.slice(0, 5) : [];

  return (
    <section className="rounded-xl border border-border bg-card p-6 shadow-xs">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed text-center transition-colors ${
          compact ? "px-6 py-6" : "px-6 py-10"
        } ${
          isDragging
            ? "border-primary bg-accent"
            : "border-border bg-muted/40 hover:border-primary/50"
        }`}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Upload className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-foreground">
          {isParsing
            ? "Reading spreadsheet..."
            : "Drag and drop your medicine inventory file here"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Supports Excel (.xlsx, .xls) and CSV (.csv) · Processed locally in your browser
        </p>
        <div className="mt-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isParsing}
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm font-medium text-foreground shadow-2xs transition-colors hover:bg-accent disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-primary" />
            Browse Files
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={onInputChange}
            className="hidden"
            aria-label="Upload Excel or CSV file"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-status-red/30 bg-status-red-bg px-4 py-3 text-sm text-status-red"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {parsedFile && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {parsedFile.fileName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {parsedFile.rows.length.toLocaleString()} records detected ·{" "}
                  {parsedFile.headers.length} columns
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onScan}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
              >
                <ScanSearch className="h-4 w-4" />
                Scan Medicines
              </button>
            </div>
          </div>

          {parsedFile.missingImportantColumns.length > 0 && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-status-orange/30 bg-status-orange-bg px-4 py-3 text-sm text-status-orange"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Some expected columns were not found</p>
                <p className="mt-0.5 text-xs">
                  Missing: {parsedFile.missingImportantColumns.join(", ")}. You can still scan
                  the file, but checks depending on these columns will be limited.
                </p>
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Data Preview (First {previewRows.length} of {parsedFile.rows.length} rows)
            </p>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-border bg-muted/60 text-muted-foreground">
                  <tr>
                    {parsedFile.headers.map((header) => (
                      <th key={header} className="whitespace-nowrap px-3 py-2 font-medium">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {previewRows.map((row, idx) => (
                    <tr key={idx}>
                      {parsedFile.headers.map((header) => (
                        <td
                          key={header}
                          className="max-w-[200px] truncate whitespace-nowrap px-3 py-2 text-foreground"
                        >
                          {row[header] || <span className="text-muted-foreground/60">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}