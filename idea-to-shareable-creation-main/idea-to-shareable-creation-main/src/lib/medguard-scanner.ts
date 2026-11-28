import * as XLSX from "xlsx";

export type ExpiryCategory = "expired" | "critical" | "expiring_soon" | "valid" | "invalid";
export type StatusBadgeType = "Inactive" | "Expired" | "Critical" | "Expiring Soon" | "Valid" | "Invalid Date";

export interface ColumnMapping {
  name: string | null;
  manufacturer: string | null;
  packSize: string | null;
  composition: string | null;
  temperature: string | null;
  licenseNumber: string | null;
  batchNumber: string | null;
  expireDate: string | null;
  status: string | null;
}

export interface ParsedSpreadsheet {
  fileName: string;
  headers: string[];
  rows: Record<string, string>[];
  columnMapping: ColumnMapping;
  missingImportantColumns: string[];
}

export interface ScannedRecord {
  rowIndex: number;
  original: Record<string, string>;
  medicineName: string;
  batchNumber: string;
  licenseNumber: string;
  rawExpireDate: string;
  parsedExpireDate: Date | null;
  daysRemaining: number | null;
  isInactive: boolean;
  expiryCategory: ExpiryCategory;
  badges: StatusBadgeType[];
  expiryAlertText: string;
  isFlagged: boolean;
  issues: DataIssueType[];
}

export type DataIssueType =
  | "duplicate_batch"
  | "missing_batch"
  | "missing_license"
  | "missing_name"
  | "invalid_date";

export interface DataIssueSummary {
  duplicateBatch: number;
  missingBatch: number;
  missingLicense: number;
  missingName: number;
  invalidDate: number;
  totalAffectedRows: number;
}

export interface ScanResult {
  fileName: string;
  scannedAt: Date;
  headers: string[];
  columnMapping: ColumnMapping;
  missingImportantColumns: string[];
  records: ScannedRecord[];
  summary: {
    total: number;
    inactive: number;
    expired: number;
    critical: number;
    expiringSoon: number;
    valid: number;
  };
  dataIssues: DataIssueSummary;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const COLUMN_PATTERNS: Record<keyof ColumnMapping, string[]> = {
  name: ["name", "medicinename", "productname", "drugname", "itemname", "medicine", "product"],
  manufacturer: ["manufacturername", "manufacturer", "mfgname", "mfg", "company", "brand"],
  packSize: ["packsize", "pack", "packaging", "unit", "unitsize"],
  composition: ["composition", "ingredients", "formula", "salt", "activeingredient"],
  temperature: ["temperature", "temp", "storage", "storagetemp", "storagetemperature"],
  licenseNumber: ["licensenumber", "licenseno", "license", "licencenumber", "licenceno", "licno", "regno"],
  batchNumber: ["batchnumber", "batchno", "batch", "lotnumber", "lotno", "lot"],
  expireDate: ["expiredate", "expirydate", "expirationdate", "expdate", "expiry", "exp", "bestbefore"],
  status: ["status", "state", "activestatus", "availability", "medicinestatus"],
};

export function detectColumns(headers: string[]): {
  mapping: ColumnMapping;
  missingImportant: string[];
} {
  const normalizedMap = new Map<string, string>();
  for (const h of headers) {
    const norm = normalizeHeader(h);
    if (norm && !normalizedMap.has(norm)) {
      normalizedMap.set(norm, h);
    }
  }

  const findMatch = (patterns: string[]): string | null => {
    for (const p of patterns) {
      const exact = normalizedMap.get(p);
      if (exact) return exact;
    }
    for (const p of patterns) {
      for (const [norm, original] of normalizedMap.entries()) {
        if (norm.includes(p)) return original;
      }
    }
    return null;
  };

  const mapping: ColumnMapping = {
    name: findMatch(COLUMN_PATTERNS.name),
    manufacturer: findMatch(COLUMN_PATTERNS.manufacturer),
    packSize: findMatch(COLUMN_PATTERNS.packSize),
    composition: findMatch(COLUMN_PATTERNS.composition),
    temperature: findMatch(COLUMN_PATTERNS.temperature),
    licenseNumber: findMatch(COLUMN_PATTERNS.licenseNumber),
    batchNumber: findMatch(COLUMN_PATTERNS.batchNumber),
    expireDate: findMatch(COLUMN_PATTERNS.expireDate),
    status: findMatch(COLUMN_PATTERNS.status),
  };

  const missingImportant: string[] = [];
  if (!mapping.name) missingImportant.push("Name");
  if (!mapping.batchNumber) missingImportant.push("Batch Number");
  if (!mapping.expireDate) missingImportant.push("Expire Date");
  if (!mapping.status) missingImportant.push("Status");

  return { mapping, missingImportant };
}

export function parseExpiryDate(raw: unknown): Date | null {
  if (raw === null || raw === undefined) return null;

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
  }

  if (typeof raw === "number" && Number.isFinite(raw) && raw > 1000 && raw < 200000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return new Date(parsed.y, parsed.m - 1, parsed.d);
    }
  }

  const text = String(raw).trim();
  if (!text) return null;

  // Pure numeric Excel serial stored as string
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const serial = Number(text);
    if (serial > 1000 && serial < 200000) {
      const parsed = XLSX.SSF.parse_date_code(serial);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return new Date(parsed.y, parsed.m - 1, parsed.d);
      }
    }
  }

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(text);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return d;
    }
    return null;
  }

  // DD/MM/YYYY or DD-MM-YYYY (when first part > 12, definitely day-first; otherwise check)
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/.exec(text);
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    const day = p1 > 12 ? p1 : p2 > 12 ? p2 : p1;
    const month = p1 > 12 ? p2 : p2 > 12 ? p1 : p2;
    const d = new Date(year, month - 1, day);
    if (d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day) {
      return d;
    }
    return null;
  }

  // Fallback to native Date.parse for formats like "15 Mar 2026" or "Mar 15, 2026"
  const ts = Date.parse(text);
  if (!Number.isNaN(ts)) {
    const d = new Date(ts);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  return null;
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(value).trim();
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheet> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("The uploaded file contains no worksheets.");
  }

  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) {
    throw new Error("Unable to read the first worksheet.");
  }

  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });

  if (rawMatrix.length === 0) {
    throw new Error("The uploaded file is empty.");
  }

  const headerRow = rawMatrix[0] ?? [];
  const headers: string[] = [];
  const seenHeaders = new Map<string, number>();

  for (let i = 0; i < headerRow.length; i++) {
    const raw = formatCellValue(headerRow[i]) || `Column ${i + 1}`;
    const count = seenHeaders.get(raw) ?? 0;
    seenHeaders.set(raw, count + 1);
    headers.push(count === 0 ? raw : `${raw} (${count + 1})`);
  }

  const rows: Record<string, string>[] = [];
  for (let r = 1; r < rawMatrix.length; r++) {
    const rawRow = rawMatrix[r];
    if (!rawRow) continue;
    const record: Record<string, string> = {};
    let hasAnyValue = false;
    for (let c = 0; c < headers.length; c++) {
      const header = headers[c];
      if (!header) continue;
      const val = formatCellValue(rawRow[c]);
      if (val) hasAnyValue = true;
      record[header] = val;
    }
    if (hasAnyValue) {
      rows.push(record);
    }
  }

  if (rows.length === 0) {
    throw new Error("No medicine records were found below the header row.");
  }

  const { mapping, missingImportant } = detectColumns(headers);
  return {
    fileName: file.name,
    headers,
    rows,
    columnMapping: mapping,
    missingImportantColumns: missingImportant,
  };
}

export function scanSpreadsheet(parsed: ParsedSpreadsheet, referenceDate: Date = new Date()): ScanResult {
  const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  const { columnMapping } = parsed;

  // Count batch occurrences to detect duplicates
  const batchCounts = new Map<string, number>();
  if (columnMapping.batchNumber) {
    for (const row of parsed.rows) {
      const batch = (row[columnMapping.batchNumber] ?? "").trim().toLowerCase();
      if (batch) {
        batchCounts.set(batch, (batchCounts.get(batch) ?? 0) + 1);
      }
    }
  }

  let inactive = 0;
  let expired = 0;
  let critical = 0;
  let expiringSoon = 0;
  let valid = 0;

  let duplicateBatchCount = 0;
  let missingBatchCount = 0;
  let missingLicenseCount = 0;
  let missingNameCount = 0;
  let invalidDateCount = 0;
  let totalAffectedRows = 0;

  const records: ScannedRecord[] = parsed.rows.map((row, idx) => {
    const medicineName = columnMapping.name ? (row[columnMapping.name] ?? "").trim() : "";
    const batchNumber = columnMapping.batchNumber ? (row[columnMapping.batchNumber] ?? "").trim() : "";
    const licenseNumber = columnMapping.licenseNumber ? (row[columnMapping.licenseNumber] ?? "").trim() : "";
    const rawExpireDate = columnMapping.expireDate ? (row[columnMapping.expireDate] ?? "").trim() : "";
    const rawStatus = columnMapping.status ? (row[columnMapping.status] ?? "").trim() : "";

    const isInactive = rawStatus.toLowerCase().includes("inactive");
    const parsedExpireDate = parseExpiryDate(rawExpireDate);

    let daysRemaining: number | null = null;
    let expiryCategory: ExpiryCategory = "invalid";

    if (parsedExpireDate) {
      daysRemaining = Math.round((parsedExpireDate.getTime() - today.getTime()) / msPerDay);
      if (daysRemaining < 0) {
        expiryCategory = "expired";
      } else if (daysRemaining <= 7) {
        expiryCategory = "critical";
      } else if (daysRemaining <= 30) {
        expiryCategory = "expiring_soon";
      } else {
        expiryCategory = "valid";
      }
    }

    const badges: StatusBadgeType[] = [];
    if (isInactive) badges.push("Inactive");
    if (expiryCategory === "expired") badges.push("Expired");
    else if (expiryCategory === "critical") badges.push("Critical");
    else if (expiryCategory === "expiring_soon") badges.push("Expiring Soon");
    else if (expiryCategory === "valid") badges.push("Valid");
    else badges.push("Invalid Date");

    const alertParts: string[] = [];
    if (isInactive) alertParts.push("Inactive");
    if (expiryCategory === "expired") alertParts.push("Expired");
    else if (expiryCategory === "critical") {
      alertParts.push(daysRemaining === 0 ? "Critical (Today)" : `Critical (${daysRemaining}d)`);
    } else if (expiryCategory === "expiring_soon") {
      alertParts.push(`Expiring Soon (${daysRemaining}d)`);
    } else if (expiryCategory === "valid") {
      alertParts.push("Valid");
    } else {
      alertParts.push("Invalid Date");
    }

    if (isInactive) inactive++;
    if (expiryCategory === "expired") expired++;
    else if (expiryCategory === "critical") critical++;
    else if (expiryCategory === "expiring_soon") expiringSoon++;
    else if (expiryCategory === "valid") valid++;

    const issues: DataIssueType[] = [];
    if (columnMapping.batchNumber) {
      if (!batchNumber) {
        issues.push("missing_batch");
        missingBatchCount++;
      } else if ((batchCounts.get(batchNumber.toLowerCase()) ?? 0) > 1) {
        issues.push("duplicate_batch");
        duplicateBatchCount++;
      }
    }
    if (columnMapping.licenseNumber && !licenseNumber) {
      issues.push("missing_license");
      missingLicenseCount++;
    }
    if (columnMapping.name && !medicineName) {
      issues.push("missing_name");
      missingNameCount++;
    }
    if (columnMapping.expireDate && !parsedExpireDate) {
      issues.push("invalid_date");
      invalidDateCount++;
    }

    if (issues.length > 0) totalAffectedRows++;

    const isFlagged =
      isInactive ||
      expiryCategory === "expired" ||
      expiryCategory === "critical" ||
      expiryCategory === "expiring_soon" ||
      expiryCategory === "invalid";

    return {
      rowIndex: idx + 1,
      original: row,
      medicineName,
      batchNumber,
      licenseNumber,
      rawExpireDate,
      parsedExpireDate,
      daysRemaining,
      isInactive,
      expiryCategory,
      badges,
      expiryAlertText: alertParts.join(" · "),
      isFlagged,
      issues,
    };
  });

  return {
    fileName: parsed.fileName,
    scannedAt: referenceDate,
    headers: parsed.headers,
    columnMapping,
    missingImportantColumns: parsed.missingImportantColumns,
    records,
    summary: {
      total: records.length,
      inactive,
      expired,
      critical,
      expiringSoon: critical + expiringSoon,
      valid,
    },
    dataIssues: {
      duplicateBatch: duplicateBatchCount,
      missingBatch: missingBatchCount,
      missingLicense: missingLicenseCount,
      missingName: missingNameCount,
      invalidDate: invalidDateCount,
      totalAffectedRows,
    },
  };
}

export function exportScannedToExcel(result: ScanResult, mode: "all" | "flagged"): void {
  const rowsToExport = mode === "flagged" ? result.records.filter((r) => r.isFlagged) : result.records;

  const exportData = rowsToExport.map((rec) => {
    const row: Record<string, string> = {};
    for (const header of result.headers) {
      row[header] = rec.original[header] ?? "";
    }
    row["Expiry Alert"] = rec.expiryAlertText;
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(exportData, {
    header: [...result.headers, "Expiry Alert"],
  });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    mode === "flagged" ? "Flagged Medicines" : "Scanned Inventory",
  );

  const baseName = result.fileName.replace(/\.[^.]+$/, "");
  const suffix = mode === "flagged" ? "flagged-medicines" : "scanned-inventory";
  XLSX.writeFile(workbook, `${baseName}-${suffix}.xlsx`);
}