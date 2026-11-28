import { describe, expect, it } from "vitest";
import { detectColumns, scanSpreadsheet, type ParsedSpreadsheet } from "@/lib/medguard-scanner";

const REF_DATE = new Date(2026, 10, 28); // 2026-11-28

function makeParsed(rows: Record<string, string>[]): ParsedSpreadsheet {
  const headers = ["Name", "License Number", "Batch Number", "Expire Date", "Status"];
  const { mapping, missingImportant } = detectColumns(headers);
  return {
    fileName: "inventory.xlsx",
    headers,
    rows,
    columnMapping: mapping,
    missingImportantColumns: missingImportant,
  };
}

describe("MedGuard expiry and status detection", () => {
  it("classifies expired, critical (<=7d), expiring soon (<=30d), valid (>30d), and combined Inactive + Expired", () => {
    const parsed = makeParsed([
      { Name: "Amoxicillin", "License Number": "L1", "Batch Number": "B1", "Expire Date": "2026-11-20", Status: "Inactive" },
      { Name: "Paracetamol", "License Number": "L2", "Batch Number": "B2", "Expire Date": "2026-12-03", Status: "Active" },
      { Name: "Ibuprofen", "License Number": "L3", "Batch Number": "B3", "Expire Date": "2026-12-20", Status: "Active" },
      { Name: "Cetirizine", "License Number": "L4", "Batch Number": "B4", "Expire Date": "2027-03-15", Status: "Active" },
    ]);

    const result = scanSpreadsheet(parsed, REF_DATE);

    expect(result.records[0]?.badges).toEqual(["Inactive", "Expired"]);
    expect(result.records[1]?.badges).toEqual(["Critical"]);
    expect(result.records[2]?.badges).toEqual(["Expiring Soon"]);
    expect(result.records[3]?.badges).toEqual(["Valid"]);

    expect(result.summary.total).toBe(4);
    expect(result.summary.inactive).toBe(1);
    expect(result.summary.expired).toBe(1);
    expect(result.summary.critical).toBe(1);
    expect(result.summary.expiringSoon).toBe(2);
  });

  it("detects duplicate batches, missing batch/license/name, and invalid expiry dates", () => {
    const parsed = makeParsed([
      { Name: "Med A", "License Number": "L1", "Batch Number": "DUP1", "Expire Date": "2027-01-10", Status: "Active" },
      { Name: "", "License Number": "", "Batch Number": "DUP1", "Expire Date": "not-a-date", Status: "Active" },
      { Name: "Med C", "License Number": "L3", "Batch Number": "", "Expire Date": "2027-01-10", Status: "Active" },
    ]);

    const result = scanSpreadsheet(parsed, REF_DATE);
    expect(result.dataIssues.duplicateBatch).toBe(2);
    expect(result.dataIssues.missingBatch).toBe(1);
    expect(result.dataIssues.missingLicense).toBe(1);
    expect(result.dataIssues.missingName).toBe(1);
    expect(result.dataIssues.invalidDate).toBe(1);
    expect(result.dataIssues.totalAffectedRows).toBe(3);
  });
});