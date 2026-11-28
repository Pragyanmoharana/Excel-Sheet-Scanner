import { createContext, useContext, useState, type ReactNode } from "react";
import {
  scanSpreadsheet,
  type ParsedSpreadsheet,
  type ScanResult,
} from "./medguard-scanner";

interface MedGuardContextValue {
  parsedFile: ParsedSpreadsheet | null;
  scanResult: ScanResult | null;
  setParsedFile: (parsed: ParsedSpreadsheet | null) => void;
  runScan: (parsed?: ParsedSpreadsheet) => ScanResult | null;
  clearAll: () => void;
}

const MedGuardContext = createContext<MedGuardContextValue | null>(null);

export function MedGuardProvider({ children }: { children: ReactNode }) {
  const [parsedFile, setParsedFileState] = useState<ParsedSpreadsheet | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);

  const setParsedFile = (parsed: ParsedSpreadsheet | null) => {
    setParsedFileState(parsed);
    if (!parsed) setScanResult(null);
  };

  const runScan = (override?: ParsedSpreadsheet) => {
    const target = override ?? parsedFile;
    if (!target) return null;
    const result = scanSpreadsheet(target, new Date());
    setScanResult(result);
    return result;
  };

  const clearAll = () => {
    setParsedFileState(null);
    setScanResult(null);
  };

  return (
    <MedGuardContext.Provider value={{ parsedFile, scanResult, setParsedFile, runScan, clearAll }}>
      {children}
    </MedGuardContext.Provider>
  );
}

export function useMedGuard() {
  const ctx = useContext(MedGuardContext);
  if (!ctx) {
    throw new Error("useMedGuard must be used within MedGuardProvider");
  }
  return ctx;
}