import { useState } from 'react'
import { ChartTooltip } from './ChartFrame'
import { compactNumber, percent } from './scale'

export interface HBarDatum {
  label: string
  count: number
  /** Optional per-row colour. Defaults to the single-series slot. */
  color?: string
}

interface HBarChartProps {
  data: HBarDatum[]
  color?: string
  /** Cap the rows drawn; the remainder folds into an "Other" row. */
  maxRows?: number
  unit?: string
}

export function HBarChart({
  data,
  color = 'var(--series-1)',
  maxRows = 7,
  unit = 'applications',
}: HBarChartProps) {
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null)

  // Never grow a palette — surplus categories fold into one "Other" row.
  const sorted = [...data].sort((a, b) => b.count - a.count)
  const head = sorted.slice(0, maxRows)
  const tail = sorted.slice(maxRows)
  const rows =
    tail.length > 0
      ? [...head, { label: `Other (${tail.length})`, count: tail.reduce((s, d) => s + d.count, 0) }]
      : head

  const max = Math.max(1, ...rows.map((r) => r.count))
  const total = rows.reduce((sum, r) => sum + r.count, 0)

  if (!rows.length) {
    return <p className="py-6 text-center text-[11px] text-ink-muted">Nothing to show yet.</p>
  }

  return (
    <div className="relative space-y-1.5">
      {rows.map((row, index) => (
        <div
          key={row.label}
          className="grid items-center gap-2"
          style={{ gridTemplateColumns: 'minmax(4rem, 7rem) minmax(0,1fr) 2.5rem' }}
          onMouseEnter={(e) => {
            const own = e.currentTarget.getBoundingClientRect()
            const parent = e.currentTarget.parentElement!.getBoundingClientRect()
            setHover({
              index,
              x: own.left - parent.left + own.width / 2,
              y: own.top - parent.top + 4,
            })
          }}
          onMouseLeave={() => setHover((h) => (h?.index === index ? null : h))}
        >
          <span className="truncate text-[11px] text-ink-2" title={row.label}>
            {row.label}
          </span>

          <div className="h-4">
            <div
              className="h-full transition-[width] duration-500"
              style={{
                width: `${Math.max((row.count / max) * 100, row.count > 0 ? 1.5 : 0)}%`,
                background: ('color' in row && row.color) || color,
                borderRadius: '0 4px 4px 0',
              }}
            />
          </div>

          <span className="text-right text-[11px] text-ink tabular">
            {compactNumber(row.count)}
          </span>
        </div>
      ))}

      {hover ? (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          title={rows[hover.index].label}
          rows={[
            { label: unit, value: compactNumber(rows[hover.index].count) },
            { label: 'share', value: percent(rows[hover.index].count / (total || 1), 0) },
          ]}
        />
      ) : null}
    </div>
  )
}
