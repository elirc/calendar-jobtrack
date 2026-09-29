import { useMemo, useState } from 'react'
import { addDays, format, getISOWeek, isSameMonth, isToday, startOfWeek } from 'date-fns'
import type { Category, DateKey, EventOccurrence } from '@/types'
import { cn } from '@/lib/cn'
import { daysBetweenKeys, fromDateKey } from '@/lib/date'
import { spansWholeDay } from '@/lib/recurrence'
import { categoryColor } from './colors'
import { EventChip } from './EventChip'

interface MonthViewProps {
  days: DateKey[]
  buckets: Map<DateKey, EventOccurrence[]>
  cursor: Date
  categories: Category[]
  weekStartsOn: 0 | 1
  use24Hour: boolean
  showWeekNumbers: boolean
  onCreate: (date: DateKey) => void
  onOpen: (occ: EventOccurrence) => void
  onMove: (eventId: string, dayDelta: number) => void
  onShowDay: (date: DateKey) => void
}

const MAX_CHIPS = 3

export function MonthView({
  days,
  buckets,
  cursor,
  categories,
  weekStartsOn,
  use24Hour,
  showWeekNumbers,
  onCreate,
  onOpen,
  onMove,
  onShowDay,
}: MonthViewProps) {
  const [dragging, setDragging] = useState<EventOccurrence | null>(null)
  const [dropTarget, setDropTarget] = useState<DateKey | null>(null)

  const weekdayLabels = useMemo(() => {
    const base = startOfWeek(new Date(), { weekStartsOn })
    return Array.from({ length: 7 }, (_, i) => format(addDays(base, i), 'EEE'))
  }, [weekStartsOn])

  const weeks = useMemo(() => {
    const out: DateKey[][] = []
    for (let i = 0; i < days.length; i += 7) out.push(days.slice(i, i + 7))
    return out
  }, [days])

  const handleDrop = (target: DateKey) => {
    setDropTarget(null)
    const occ = dragging
    setDragging(null)
    if (!occ) return
    const delta = daysBetweenKeys(occ.date, target)
    if (delta !== 0) onMove(occ.event.id, delta)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="grid border-b border-line bg-surface"
        style={{ gridTemplateColumns: gridColumns(showWeekNumbers) }}
      >
        {showWeekNumbers ? <div /> : null}
        {weekdayLabels.map((label) => (
          <div key={label} className="px-2 py-2 text-center text-[11px] font-medium text-ink-muted">
            {label}
          </div>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 auto-rows-fr">
        {weeks.map((week) => (
          <div
            key={week[0]}
            className="grid border-b border-line last:border-b-0"
            style={{ gridTemplateColumns: gridColumns(showWeekNumbers) }}
          >
            {showWeekNumbers ? (
              <div className="flex items-start justify-center border-r border-line pt-2 text-[10px] text-ink-muted tabular">
                {getISOWeek(fromDateKey(week[0]))}
              </div>
            ) : null}

            {week.map((day) => {
              const date = fromDateKey(day)
              const occurrences = buckets.get(day) ?? []
              const outside = !isSameMonth(date, cursor)
              const today = isToday(date)
              const visible = occurrences.slice(0, MAX_CHIPS)
              const overflow = occurrences.length - visible.length

              return (
                <div
                  key={day}
                  onClick={() => onCreate(day)}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (dropTarget !== day) setDropTarget(day)
                  }}
                  onDragLeave={() => setDropTarget((t) => (t === day ? null : t))}
                  onDrop={(e) => {
                    e.preventDefault()
                    handleDrop(day)
                  }}
                  className={cn(
                    'group relative min-h-24 cursor-pointer border-r border-line px-1 pb-1 pt-1 transition last:border-r-0',
                    outside ? 'bg-plane/40' : 'bg-surface',
                    dropTarget === day && 'bg-accent-wash',
                  )}
                >
                  <div className="flex items-center justify-between px-1">
                    <span
                      className={cn(
                        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] tabular',
                        today
                          ? 'bg-accent font-semibold text-accent-ink'
                          : outside
                            ? 'text-ink-muted'
                            : 'text-ink-2',
                      )}
                    >
                      {format(date, 'd')}
                    </span>
                    <span className="text-[10px] text-ink-muted opacity-0 transition group-hover:opacity-100">
                      +
                    </span>
                  </div>

                  <div className="mt-0.5 space-y-0.5">
                    {visible.map((occ) => (
                      <EventChip
                        key={occ.key}
                        occ={occ}
                        color={categoryColor(categories, occ.event.categoryId)}
                        use24Hour={use24Hour}
                        onOpen={onOpen}
                        onDragStart={setDragging}
                        filled={occ.event.allDay || spansWholeDay(occ, day)}
                      />
                    ))}
                    {overflow > 0 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onShowDay(day)
                        }}
                        className="w-full rounded px-1.5 py-0.5 text-left text-[11px] text-ink-muted transition hover:bg-surface-2 hover:text-ink"
                      >
                        +{overflow} more
                      </button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function gridColumns(showWeekNumbers: boolean): string {
  return showWeekNumbers ? '2.25rem repeat(7, minmax(0, 1fr))' : 'repeat(7, minmax(0, 1fr))'
}
