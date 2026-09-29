import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Shared chart chrome: title, optional subtitle, an action slot, and the plot.
 * Every chart in the app sits in one of these so headings, spacing and the
 * hairline border stay identical across the dashboard.
 */
export function ChartFrame({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={cn('card flex flex-col p-4', className)}>
      <header className="mb-3 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-[11px] text-ink-muted">{subtitle}</p> : null}
        </div>
        {action}
      </header>
      <div className={cn('min-w-0 flex-1', bodyClassName)}>{children}</div>
    </section>
  )
}

/** The hover card every chart shares. Positioned by its parent. */
export function ChartTooltip({
  x,
  y,
  title,
  rows,
}: {
  x: number
  y: number
  title: string
  rows: { label: string; value: string; color?: string }[]
}) {
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-20 min-w-28 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-surface px-2.5 py-1.5 shadow-lg"
      style={{ left: x, top: y - 8 }}
    >
      <p className="text-[11px] font-semibold text-ink">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-2">
          {row.color ? (
            <span
              aria-hidden
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: row.color }}
            />
          ) : null}
          <span className="text-ink-muted">{row.label}</span>
          <span className="ml-auto font-medium text-ink tabular">{row.value}</span>
        </p>
      ))}
    </div>
  )
}
