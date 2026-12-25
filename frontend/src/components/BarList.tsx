export interface BarRow {
  key: string | number
  label: string
  /** Sets the length of the bar. */
  value: number
  /** The number as people read it, for example "60 kg" or "₹1,500.00". */
  text: string
  /** Small extra words after the label. */
  note?: string
}

/** A ranked list with a bar under every line, so each name stays readable in any language and on any screen. */
export function BarList({ rows, label }: { rows: BarRow[]; label: string }) {
  const max = Math.max(0, ...rows.map((row) => row.value))
  return (
    <ul aria-label={label} className="space-y-3 text-sm">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 font-medium break-words">
              {row.label}
              {row.note && (
                <span className="text-muted-foreground text-xs font-normal"> · {row.note}</span>
              )}
            </span>
            <span className="money-num shrink-0 font-semibold">{row.text}</span>
          </div>
          <div aria-hidden className="bg-surface-subtle mt-1 h-2 rounded-r">
            <div
              className="bg-chart-1 h-full rounded-r"
              style={{ width: `${max > 0 ? Math.max(0, (row.value / max) * 100) : 0}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
