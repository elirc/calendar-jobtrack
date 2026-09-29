import { useEffect, useMemo, useRef, useState } from 'react'
import { endOfDay, format, isToday } from 'date-fns'
import type { Category, DateKey, EventOccurrence } from '@/types'
import { cn } from '@/lib/cn'
import { formatHourLabel, formatTime, fromDateKey, minutesIntoDay } from '@/lib/date'
import { spansWholeDay } from '@/lib/recurrence'
import { categoryColor, washOf } from './colors'
import { EventChip } from './EventChip'

const HOUR_HEIGHT = 48
const GUTTER = '3.5rem'

interface TimeGridViewProps {
  days: DateKey[]
  buckets: Map<DateKey, EventOccurrence[]>
  categories: Category[]
  use24Hour: boolean
  dayStartHour: number
  dayEndHour: number
  onCreate: (date: DateKey, hour: number) => void
  onOpen: (occ: EventOccurrence) => void
}

interface Placed {
  occ: EventOccurrence
  startMin: number
  endMin: number
  lane: number
  lanes: number
}

/**
 * Pack overlapping entries into side-by-side lanes. Entries are grouped into
 * clusters of mutual overlap so a quiet afternoon is not narrowed by a busy
 * morning.
 */
export function assignLanes(
  items: { occ: EventOccurrence; startMin: number; endMin: number }[],
): Placed[] {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin)
  const out: Placed[] = []
  let cluster: { occ: EventOccurrence; startMin: number; endMin: number }[] = []
  let clusterEnd = -Infinity

  const flush = () => {
    if (!cluster.length) return
    const laneEnds: number[] = []
    const placed: Placed[] = cluster.map((item) => {
      let lane = laneEnds.findIndex((end) => end <= item.startMin)
      if (lane === -1) {
        lane = laneEnds.length
        laneEnds.push(item.endMin)
      } else {
        laneEnds[lane] = item.endMin
      }
      return { ...item, lane, lanes: 1 }
    })
    for (const p of placed) p.lanes = laneEnds.length
    out.push(...placed)
    cluster = []
    clusterEnd = -Infinity
  }

  for (const item of sorted) {
    if (cluster.length && item.startMin >= clusterEnd) flush()
    cluster.push(item)
    clusterEnd = Math.max(clusterEnd, item.endMin)
  }
  flush()

  return out
}

export function TimeGridView({
  days,
  buckets,
  categories,
  use24Hour,
  dayStartHour,
  dayEndHour,
  onCreate,
  onOpen,
}: TimeGridViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(() => new Date())

  const startHour = Math.min(dayStartHour, dayEndHour - 1)
  const endHour = Math.max(dayEndHour, startHour + 1)
  const hours = useMemo(
    () => Array.from({ length: endHour - startHour }, (_, i) => startHour + i),
    [startHour, endHour],
  )
  const spanMinutes = (endHour - startHour) * 60

  // Refresh the "now" line every minute rather than on every render.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  // Open the grid near the working day instead of at midnight.
  useEffect(() => {
    const container = scrollRef.current
    if (!container) return
    const target = Math.max(0, (now.getHours() - startHour - 1) * HOUR_HEIGHT)
    container.scrollTop = Math.min(target, container.scrollHeight)
    // Only on mount / when the visible window changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startHour, endHour, days[0]])

  const columns = `${GUTTER} repeat(${days.length}, minmax(0, 1fr))`

  const allDayByDay = days.map((day) =>
    (buckets.get(day) ?? []).filter((occ) => occ.event.allDay || spansWholeDay(occ, day)),
  )
  const hasAllDay = allDayByDay.some((list) => list.length > 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Day headers */}
      <div className="grid border-b border-line bg-surface" style={{ gridTemplateColumns: columns }}>
        <div />
        {days.map((day) => {
          const date = fromDateKey(day)
          const today = isToday(date)
          return (
            <div key={day} className="border-l border-line px-2 py-2 text-center">
              <div className="text-[11px] font-medium text-ink-muted">{format(date, 'EEE')}</div>
              <div
                className={cn(
                  'mx-auto mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[13px] tabular',
                  today ? 'bg-accent font-semibold text-accent-ink' : 'text-ink',
                )}
              >
                {format(date, 'd')}
              </div>
            </div>
          )
        })}
      </div>

      {/* All-day strip */}
      {hasAllDay ? (
        <div
          className="grid border-b border-line bg-surface"
          style={{ gridTemplateColumns: columns }}
        >
          <div className="px-2 py-1 text-right text-[10px] text-ink-muted">all-day</div>
          {days.map((day, i) => (
            <div key={day} className="space-y-0.5 border-l border-line p-1">
              {allDayByDay[i].map((occ) => (
                <EventChip
                  key={occ.key}
                  occ={occ}
                  color={categoryColor(categories, occ.event.categoryId)}
                  use24Hour={use24Hour}
                  onOpen={onOpen}
                  filled
                />
              ))}
            </div>
          ))}
        </div>
      ) : null}

      {/* Time grid */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative grid" style={{ gridTemplateColumns: columns }}>
          {/* Hour gutter */}
          <div className="relative">
            {hours.map((hour) => (
              <div
                key={hour}
                style={{ height: HOUR_HEIGHT }}
                className="relative pr-2 text-right text-[10px] text-ink-muted"
              >
                <span className="relative -top-1.5 tabular">
                  {formatHourLabel(hour, use24Hour)}
                </span>
              </div>
            ))}
          </div>

          {days.map((day) => {
            const dayDate = fromDateKey(day)
            const dayStart = dayDate.getTime()
            const dayEnd = endOfDay(dayDate).getTime()

            const timed = (buckets.get(day) ?? [])
              .filter((occ) => !occ.event.allDay && !spansWholeDay(occ, day))
              .map((occ) => {
                // Clamp entries that spill in from a neighbouring day, and keep
                // anything outside the visible window on screen at its edge.
                const start = Math.max(occ.start.getTime(), dayStart)
                const end = Math.min(occ.end.getTime(), dayEnd)
                const startMin = minutesIntoDay(new Date(start))
                const endMin = Math.max(startMin + 15, minutesIntoDay(new Date(end)) || 24 * 60)
                return { occ, startMin, endMin }
              })

            const placed = assignLanes(timed)
            const showNowLine = isToday(dayDate)
            const nowOffset = ((minutesIntoDay(now) - startHour * 60) / spanMinutes) * 100

            return (
              <div key={day} className="relative border-l border-line">
                {hours.map((hour) => (
                  <div
                    key={hour}
                    style={{ height: HOUR_HEIGHT }}
                    onClick={() => onCreate(day, hour)}
                    className="cursor-pointer border-b border-grid transition hover:bg-surface-2/60"
                  />
                ))}

                {placed.map(({ occ, startMin, endMin, lane, lanes }) => {
                  const top = ((startMin - startHour * 60) / spanMinutes) * 100
                  const height = ((endMin - startMin) / spanMinutes) * 100
                  const clampedTop = Math.max(0, Math.min(top, 100))
                  const clampedHeight = Math.max(
                    1.6,
                    Math.min(height + Math.min(0, top), 100 - clampedTop),
                  )
                  const color = categoryColor(categories, occ.event.categoryId)
                  const compact = (clampedHeight / 100) * spanMinutes < 45

                  return (
                    <button
                      key={occ.key}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpen(occ)
                      }}
                      title={occ.event.title || 'Untitled'}
                      className="absolute overflow-hidden rounded-md px-1.5 py-0.5 text-left transition hover:brightness-[0.97]"
                      style={{
                        top: `${clampedTop}%`,
                        height: `${clampedHeight}%`,
                        // A 2px surface gap keeps neighbouring blocks separate
                        // without drawing a border around the mark.
                        left: `calc(${(lane / lanes) * 100}% + 2px)`,
                        width: `calc(${(1 / lanes) * 100}% - 4px)`,
                        background: washOf(color, 18),
                        boxShadow: `inset 2px 0 0 0 ${color}`,
                      }}
                    >
                      <div
                        className={cn(
                          'truncate text-[11px] font-medium text-ink',
                          compact && 'leading-tight',
                        )}
                      >
                        {occ.event.title.trim() || 'Untitled'}
                      </div>
                      {!compact ? (
                        <div className="truncate text-[10px] text-ink-2 tabular">
                          {formatTime(occ.start, use24Hour)} – {formatTime(occ.end, use24Hour)}
                        </div>
                      ) : null}
                    </button>
                  )
                })}

                {showNowLine && nowOffset >= 0 && nowOffset <= 100 ? (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                    style={{ top: `${nowOffset}%` }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: 'var(--critical)' }}
                    />
                    <span className="h-px flex-1" style={{ background: 'var(--critical)' }} />
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
