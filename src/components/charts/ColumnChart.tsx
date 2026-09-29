import { useState } from 'react'
import { cn } from '@/lib/cn'
import { ChartTooltip } from './ChartFrame'
import { compactNumber, labelStride, niceScale } from './scale'

export interface ColumnDatum {
  key: string
  label: string
  count: number
}

interface ColumnChartProps {
  data: ColumnDatum[]
  color?: string
  height?: number
  unit?: string
  /** A reference line, e.g. the daily application goal. */
  target?: { value: number; label: string }
}

const AXIS_WIDTH = 34

export function ColumnChart({
  data,
  color = 'var(--series-1)',
  height = 180,
  unit = 'applications',
  target,
}: ColumnChartProps) {
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null)

  const peak = Math.max(0, ...data.map((d) => d.count), target?.value ?? 0)
  const { max, ticks } = niceScale(peak)
  const stride = labelStride(data.length, 8)
  // Label only the tallest column — a value on every bar goes unread.
  const peakIndex = data.reduce((best, d, i) => (d.count > data[best].count ? i : best), 0)

  return (
    <div className="relative select-none" style={{ height: height + 24 }}>
      {/* Y axis */}
      <div
        className="absolute inset-y-0 left-0 flex flex-col-reverse justify-between pb-6 text-[10px] text-ink-muted tabular"
        style={{ width: AXIS_WIDTH, height: height }}
      >
        {ticks.map((tick) => (
          <span key={tick} className="-translate-y-1/2 pr-2 text-right leading-none">
            {compactNumber(tick)}
          </span>
        ))}
      </div>

      {/* Plot */}
      <div className="absolute inset-y-0 right-0" style={{ left: AXIS_WIDTH }}>
        <div className="relative" style={{ height }}>
          {/* Gridlines sit behind the marks, hairline and solid. */}
          {ticks.map((tick) => (
            <span
              key={tick}
              aria-hidden
              className="absolute inset-x-0 h-px"
              style={{
                bottom: `${(tick / max) * 100}%`,
                background: tick === 0 ? 'var(--axis)' : 'var(--grid)',
              }}
            />
          ))}

          {target && target.value > 0 && target.value <= max ? (
            <span
              aria-hidden
              className="absolute inset-x-0 h-px"
              style={{
                bottom: `${(target.value / max) * 100}%`,
                background: 'var(--ink-muted)',
                opacity: 0.55,
              }}
            />
          ) : null}

          <div className="absolute inset-0 flex items-end gap-0.5">
            {data.map((datum, index) => {
              const ratio = max > 0 ? datum.count / max : 0
              const isHovered = hover?.index === index

              return (
                <div
                  key={datum.key}
                  className="group relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center"
                  onMouseEnter={(e) => {
                    const parent = e.currentTarget.parentElement!.getBoundingClientRect()
                    const own = e.currentTarget.getBoundingClientRect()
                    setHover({
                      index,
                      x: own.left - parent.left + own.width / 2,
                      y: height - ratio * height,
                    })
                  }}
                  onMouseLeave={() => setHover((h) => (h?.index === index ? null : h))}
                >
                  {index === peakIndex && datum.count > 0 ? (
                    <span
                      className="absolute text-[10px] font-medium text-ink-2 tabular"
                      style={{ bottom: `calc(${ratio * 100}% + 3px)` }}
                    >
                      {compactNumber(datum.count)}
                    </span>
                  ) : null}

                  <div
                    className={cn(
                      'w-full max-w-6 transition-[height,filter] duration-300',
                      isHovered && 'brightness-110',
                    )}
                    style={{
                      height: `${Math.max(ratio * 100, datum.count > 0 ? 1.5 : 0)}%`,
                      background: color,
                      // 4px rounded data-end, square at the baseline.
                      borderRadius: '4px 4px 0 0',
                    }}
                  />
                </div>
              )
            })}
          </div>

          {hover ? (
            <ChartTooltip
              x={hover.x}
              y={hover.y}
              title={data[hover.index].label}
              rows={[{ label: unit, value: compactNumber(data[hover.index].count), color }]}
            />
          ) : null}
        </div>

        {/* X labels, thinned so they never collide. */}
        <div className="mt-1.5 flex gap-0.5">
          {data.map((datum, index) => (
            <span
              key={datum.key}
              className="min-w-0 flex-1 truncate text-center text-[10px] text-ink-muted"
            >
              {index % stride === 0 ? datum.label : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
