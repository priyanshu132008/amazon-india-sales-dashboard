// Shared executive KPI card: colored top accent, big value, optional subtext/badge.
export function KpiCard({
  label,
  value,
  sub,
  accentClass,
  badge,
}: {
  label: string;
  value: string;
  sub?: string;
  accentClass: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-border-c bg-card">
      <div className={`h-1 ${accentClass}`} aria-hidden="true" />
      <div className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        <p className="num mt-1.5 text-xl font-bold leading-tight text-ink xl:text-[1.35rem]">
          {value}
        </p>
        {sub && <p className="num mt-1 text-[11px] text-muted">{sub}</p>}
        {badge}
      </div>
    </div>
  );
}
