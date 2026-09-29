import { useMemo, useState } from 'react'
import { addDays, format, startOfWeek } from 'date-fns'
import type { DateKey } from '@/types'
import { fromDateKey, toDateKey } from '@/lib/date'
import { ChartTooltip } from './ChartFrame'

interface HeatmapProps {
  perDay: Map<DateKey, number>
  from: Date
  to: Date
  weekStartsOn: 0 | 1
  dailyGoal: number
}

const STEPS = ['var(--heat-0)', 'var(--heat-1)', 'var(--heat-2)', 'var(--heat-3)', 'var(--heat-4)']

/** Intensity is measured against the user's own goal, not an absolute count. */
function bucketOf(count: number, goal: number): number {
  if (count <= 0) return 0
  const target = Math.max(1, goal)
  if (count < target) return 1
  if (count < target * 1.5) return 2
  if (count < target * 2.5) return 3
  return 4
}

export function Heatmap({ perDay, from, to, weekStartsOn, dailyGoal }: HeatmapProps) {
  const [hover, setHover] = useState<{ date: DateKey; count: number; x: number; y: number } | null>(
    null,
  )

  const weeks = useMemo(() => {
    const start = startOfWeek(from, { weekStartsOn })
    const out: DateKey[][] = []
    let cursor = start
    // Guard the loop; a decade of weeks is far more than any view asks for.
    for (let w = 0; w < 600 && cursor <= to; w++) {
      out.push(Array.from({ length: 7 }, (_, i) => toDateKey(addDays(cursor, i))))
      cursor = addDays(cursor, 7)
    }
    return out
  }, [from, to, weekStartsOn])

  const monthLabels = useMemo(
    () =>
      weeks.map((week, index) => {
        const first = fromDateKey(week[0])
        const prev = index > 0 ? fromDateKey(weeks[index - 1][0]) : null
        const isNewMonth = !prev || prev.getMonth() !== first.getMonth()
        return isNewMonth && first.getDate() <= 14 ? format(first, 'MMM') : ''
      }),
    [weeks],
  )

  const toKey = toDateKey(to)
  const fromKey = toDateKey(from)

  return (
    <div className="relative" data-heatmap-root>
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-full">
          <div className="flex gap-[3px] pl-7">
            {monthLabels.map((label, index) => (
              <span
                key={weeks[index][0]}
                className="w-[11px] shrink-0 text-[9px] text-ink-muted"
                style={{ visibility: label ? 'visible' : 'hidden' }}
              >
                {label}
              </span>
            ))}
          </div>

          <div className="mt-1 flex gap-[3px]">
            {/* Weekday gutter — only alternate rows are labelled to stay quiet. */}
            <div className="flex w-6 shrink-0 flex-col gap-[3px] pr-1 text-right">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} className="h-[11px] text-[9px] leading-[11px] text-ink-muted">
                  {i % 2 === 1 ? format(addDays(startOfWeek(from, { weekStartsOn }), i), 'EEEEE') : ''}
                </span>
              ))}
            </div>

            {weeks.map((week) => (
              <div key={week[0]} className="flex shrink-0 flex-col gap-[3px]">
                {week.map((day) => {
                  const inRange = day >= fromKey && day <= toKey
                  const count = perDay.get(day) ?? 0
                  const bucket = bucketOf(count, dailyGoal)

                  return (
                    <div
                      key={day}
                      role="img"
                      aria-label={`${day}: ${count} applications`}
                      onMouseEnter={(e) => {
                        const own = e.currentTarget.getBoundingClientRect()
                        const parent = e.currentTarget
                          .closest('[data-heatmap-root]')!
                          .getBoundingClientRect()
                        setHover({
                          date: day,
                          count,
                          x: own.left - parent.left + own.width / 2,
                          y: own.top - parent.top,
                        })
                      }}
                      onMouseLeave={() => setHover((h) => (h?.date === day ? null : h))}
                      className="h-[11px] w-[11px] rounded-[2px] transition"
                      style={{
                        background: inRange ? STEPS[bucket] : 'transparent',
                        opacity: inRange ? 1 : 0,
                      }}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1.5 pl-7 text-[10px] text-ink-muted">
        <span>Less</span>
        {STEPS.map((step) => (
          <span
            key={step}
            className="h-[9px] w-[9px] rounded-[2px]"
            style={{ background: step }}
          />
        ))}
        <span>More</span>
        <span className="ml-auto">Shaded against a goal of {Math.max(1, dailyGoal)}/day</span>
      </div>

      {hover ? (
        <ChartTooltip
          x={hover.x}
          y={hover.y}
          title={format(fromDateKey(hover.date), 'EEE d MMM yyyy')}
          rows={[{ label: 'applications', value: String(hover.count) }]}
        />
      ) : null}
    </div>
  )
}
