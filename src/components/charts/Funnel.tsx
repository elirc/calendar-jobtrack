import { useState } from 'react'
import type { FunnelStep } from '@/features/stats/analytics'
import { ChartTooltip } from './ChartFrame'
import { compactNumber, percent } from './scale'

/** Ordinal ramp — one hue, stepped so each stage reads as further along. */
const ORDINAL = ['var(--ord-1)', 'var(--ord-2)', 'var(--ord-3)', 'var(--ord-4)']

export function Funnel({ steps }: { steps: FunnelStep[] }) {
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null)
  const max = Math.max(1, ...steps.map((s) => s.count))

  return (
    <div className="relative space-y-2">
      {steps.map((step, index) => {
        const ratio = step.count / max
        const color = ORDINAL[Math.min(index, ORDINAL.length - 1)]

        return (
          <div
            key={step.stage}
            className="grid items-center gap-2"
            style={{ gridTemplateColumns: '4.5rem minmax(0,1fr) 3.5rem' }}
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
            <span className="truncate text-[11px] text-ink-2">{step.label}</span>

            <div className="h-6">
              <div
                className="h-full transition-[width] duration-500"
                style={{
                  width: `${Math.max(ratio * 100, step.count > 0 ? 1.5 : 0)}%`,
                  background: color,
                  borderRadius: '0 4px 4px 0',
                }}
              />
            </div>

            <span className="text-right text-[11px] font-medium text-ink tabular">
              {compactNumber(step.count)}
            </span>
          </div>
        )
      })}

      {hover ? (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          title={steps[hover.index].label}
          rows={[
            { label: 'Reached', value: compactNumber(steps[hover.index].count) },
            {
              label: hover.index === 0 ? 'Of all applied' : `From ${steps[hover.index - 1].label}`,
              value: percent(steps[hover.index].conversion, 0),
            },
          ]}
        />
      ) : null}
    </div>
  )
}
