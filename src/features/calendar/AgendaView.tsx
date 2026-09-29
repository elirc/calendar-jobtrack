import { format, isToday } from 'date-fns'
import { CalendarX2, MapPin, Repeat } from 'lucide-react'
import type { Category, DateKey, EventOccurrence } from '@/types'
import { cn } from '@/lib/cn'
import { formatEventRange, fromDateKey, relativeDayLabel } from '@/lib/date'
import { EmptyState } from '@/components/ui/EmptyState'
import { categoryColor, categoryName } from './colors'

interface AgendaViewProps {
  days: DateKey[]
  buckets: Map<DateKey, EventOccurrence[]>
  categories: Category[]
  use24Hour: boolean
  onOpen: (occ: EventOccurrence) => void
  emptyAction?: React.ReactNode
}

export function AgendaView({
  days,
  buckets,
  categories,
  use24Hour,
  onOpen,
  emptyAction,
}: AgendaViewProps) {
  const populated = days.filter((day) => (buckets.get(day) ?? []).length > 0)

  if (!populated.length) {
    return (
      <div className="p-6">
        <EmptyState
          icon={CalendarX2}
          title="Nothing scheduled"
          body="No entries in the next 60 days. Add one to see it here."
          action={emptyAction}
        />
      </div>
    )
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <ul className="divide-y divide-[var(--border)]">
        {populated.map((day) => {
          const date = fromDateKey(day)
          const occurrences = buckets.get(day) ?? []

          return (
            <li key={day} className="flex gap-4 px-4 py-3.5 sm:px-6">
              <div className="w-20 shrink-0 pt-0.5">
                <div
                  className={cn(
                    'text-[13px] font-semibold',
                    isToday(date) ? 'text-accent' : 'text-ink',
                  )}
                >
                  {format(date, 'EEE d')}
                </div>
                <div className="text-[11px] text-ink-muted">{format(date, 'MMM yyyy')}</div>
                <div className="mt-0.5 text-[11px] text-ink-muted">{relativeDayLabel(date)}</div>
              </div>

              <ul className="min-w-0 flex-1 space-y-1.5">
                {occurrences.map((occ) => {
                  const color = categoryColor(categories, occ.event.categoryId)
                  return (
                    <li key={occ.key}>
                      <button
                        type="button"
                        onClick={() => onOpen(occ)}
                        className="flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-surface-2"
                      >
                        <span
                          aria-hidden
                          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                          style={{ background: color }}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium text-ink">
                              {occ.event.title.trim() || 'Untitled'}
                            </span>
                            {occ.event.recurrence ? (
                              <Repeat size={11} className="shrink-0 text-ink-muted" />
                            ) : null}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink-muted">
                            <span className="tabular">
                              {formatEventRange(occ.start, occ.end, occ.event.allDay, use24Hour)}
                            </span>
                            <span>·</span>
                            <span>{categoryName(categories, occ.event.categoryId)}</span>
                            {occ.event.location ? (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  <MapPin size={11} />
                                  {occ.event.location}
                                </span>
                              </>
                            ) : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
