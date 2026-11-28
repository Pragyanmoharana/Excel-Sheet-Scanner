import { AlertOctagon, Ban, Clock, Package } from "lucide-react";
import type { ScanResult } from "@/lib/medguard-scanner";

interface SummaryCardsProps {
  summary: ScanResult["summary"];
}

export function SummaryCards({ summary }: SummaryCardsProps) {
  const cards = [
    {
      label: "Total Medicines",
      value: summary.total,
      detail: `${summary.valid.toLocaleString()} valid (>30d)`,
      icon: Package,
      accentClass: "text-primary bg-primary/10",
      borderClass: "border-border",
    },
    {
      label: "Inactive Medicines",
      value: summary.inactive,
      detail: "Marked Inactive in status",
      icon: Ban,
      accentClass: "text-status-red bg-status-red-bg",
      borderClass: summary.inactive > 0 ? "border-status-red/30" : "border-border",
    },
    {
      label: "Expired Medicines",
      value: summary.expired,
      detail: "Past expiry date",
      icon: AlertOctagon,
      accentClass: "text-status-red bg-status-red-bg",
      borderClass: summary.expired > 0 ? "border-status-red/30" : "border-border",
    },
    {
      label: "Expiring Soon",
      value: summary.expiringSoon,
      detail: `${summary.critical.toLocaleString()} critical (≤7d)`,
      icon: Clock,
      accentClass: "text-status-orange bg-status-orange-bg",
      borderClass: summary.expiringSoon > 0 ? "border-status-orange/30" : "border-border",
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Summary">
      {cards.map(({ label, value, detail, icon: Icon, accentClass, borderClass }) => (
        <div
          key={label}
          className={`rounded-xl border ${borderClass} bg-card p-5 shadow-xs`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {label}
              </p>
              <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-foreground">
                {value.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
            </div>
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${accentClass}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}