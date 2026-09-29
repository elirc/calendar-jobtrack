import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { compactNumber } from './scale'

interface StatTileProps {
  label: string
  value: ReactNode
  /** Signed change against a named period, e.g. `{ value: 3, period: 'prev 7 days' }`. */
  delta?: { value: number; period: string; upIsGood?: boolean }
  hint?: string
  /** Up to ~12 points; the last one is drawn in the accent. */
  trend?: number[]
  className?: string
}

export function StatTile({ label, value, delta, hint, trend, className }: StatTileProps) {
  return (
    <div className={cn('card flex flex-col gap-1 p-3.5', className)}>
      <p className="text-[11px] font-medium text-ink-muted">{label}</p>

      <p className="text-2xl font-semibold leading-none text-ink">{value}</p>

      {delta ? <Delta {...delta} /> : null}
      {hint ? <p className="text-[11px] text-ink-muted">{hint}</p> : null}
      {trend && trend.length > 1 ? <Sparkline points={trend} /> : null}
    </div>
  )
}

function Delta({
  value,
  period,
  upIsGood = true,
}: {
  value: number
  period: string
  upIsGood?: boolean
}) {
  if (value === 0) {
    return <p className="text-[11px] text-ink-muted">No change vs {period}</p>
  }
  const good = value > 0 === upIsGood
  return (
    <p className="text-[11px] text-ink-muted">
      <span
        className="font-medium tabular"
        style={{ color: good ? 'var(--delta-up)' : 'var(--critical)' }}
      >
        {value > 0 ? '+' : ''}
        {compactNumber(value)}
      </span>{' '}
      vs {period}
    </p>
  )
}

function Sparkline({ points }: { points: number[] }) {
  const width = 100
  const height = 22
  const max = Math.max(1, ...points)
  const step = points.length > 1 ? width / (points.length - 1) : width

  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(i * step).toFixed(2)} ${(height - (p / max) * height).toFixed(2)}`)
    .join(' ')

  const lastX = (points.length - 1) * step
  const lastY = height - (points[points.length - 1] / max) * height

  return (
    <svg
      viewBox={`0 0 ${width} ${height + 4}`}
      className="mt-0.5 h-6 w-full"
      preserveAspectRatio="none"
      aria-hidden
    >
      <path
        d={path}
        fill="none"
        stroke="var(--ink-muted)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {/* The current period gets the accent and a surface ring so it reads
          against the line it sits on. */}
      <circle cx={lastX} cy={lastY} r={3.5} fill="var(--surface)" />
      <circle cx={lastX} cy={lastY} r={2.5} fill="var(--accent)" />
    </svg>
  )
}
