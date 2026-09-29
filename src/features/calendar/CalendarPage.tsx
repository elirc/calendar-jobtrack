import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { CalendarPlus, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import type { CalendarView, DateKey, EventOccurrence } from '@/types'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { TextInput } from '@/components/ui/Field'
import { cn } from '@/lib/cn'
import {
  dateKeyRange,
  daysBetweenKeys,
  fromDateKey,
  joinLocal,
  parseLocal,
  splitLocal,
  toDateKey,
  toLocalDateTime,
} from '@/lib/date'
import { expandEvents, occurrencesByDay } from '@/lib/recurrence'
import { draftEvent, useCalendar, type NewEvent } from '@/store/calendar'
import { useSettings } from '@/store/settings'
import { MonthView } from './MonthView'
import { TimeGridView } from './TimeGridView'
import { AgendaView } from './AgendaView'
import { EventEditor, type EditScope, type EventEditorTarget } from './EventEditor'
import { slotColor } from './colors'

const VIEW_OPTIONS: { value: CalendarView; label: string; title: string }[] = [
  { value: 'month', label: 'Month', title: 'Month view (M)' },
  { value: 'week', label: 'Week', title: 'Week view (W)' },
  { value: 'day', label: 'Day', title: 'Day view (D)' },
  { value: 'agenda', label: 'Agenda', title: 'Agenda view (A)' },
]

export function CalendarPage() {
  const settings = useSettings()
  const events = useCalendar((s) => s.events)
  const categories = useCalendar((s) => s.categories)
  const addEvent = useCalendar((s) => s.addEvent)
  const updateEvent = useCalendar((s) => s.updateEvent)
  const deleteEvent = useCalendar((s) => s.deleteEvent)
  const deleteOccurrence = useCalendar((s) => s.deleteOccurrence)
  const detachOccurrence = useCalendar((s) => s.detachOccurrence)
  const shiftEvent = useCalendar((s) => s.shiftEvent)
  const toggleCategoryHidden = useCalendar((s) => s.toggleCategoryHidden)

  const [view, setView] = useState<CalendarView>(settings.defaultView)
  const [cursor, setCursor] = useState(() => new Date())
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState<EventEditorTarget | null>(null)
  const [pendingSeriesDelete, setPendingSeriesDelete] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  const { weekStartsOn, use24Hour } = settings

  /* ------------------------------- visible range ------------------------------ */

  const { rangeStart, rangeEnd, days } = useMemo(() => {
    let start: Date
    let end: Date
    if (view === 'month') {
      start = startOfWeek(startOfMonth(cursor), { weekStartsOn })
      end = endOfWeek(endOfMonth(cursor), { weekStartsOn })
      // Always draw six rows so the grid height never jumps between months.
      const weeks = Math.round((end.getTime() - start.getTime()) / (7 * 86_400_000))
      if (weeks < 6) end = addDays(end, (6 - weeks) * 7)
    } else if (view === 'week') {
      start = startOfWeek(cursor, { weekStartsOn })
      end = endOfWeek(cursor, { weekStartsOn })
    } else if (view === 'day') {
      start = cursor
      end = cursor
    } else {
      start = cursor
      end = addDays(cursor, 60)
    }
    return { rangeStart: start, rangeEnd: end, days: dateKeyRange(start, end) }
  }, [view, cursor, weekStartsOn])

  const hiddenCategoryIds = useMemo(
    () => new Set(categories.filter((c) => c.hidden).map((c) => c.id)),
    [categories],
  )

  const buckets = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const visible = events.filter((e) => !hiddenCategoryIds.has(e.categoryId))
    let occurrences = expandEvents(visible, rangeStart, rangeEnd, weekStartsOn)
    if (needle) {
      occurrences = occurrences.filter((o) =>
        [o.event.title, o.event.notes, o.event.location]
          .join(' ')
          .toLowerCase()
          .includes(needle),
      )
    }
    return occurrencesByDay(occurrences, days)
  }, [events, hiddenCategoryIds, rangeStart, rangeEnd, weekStartsOn, query, days])

  /* --------------------------------- navigation ------------------------------- */

  const step = useCallback(
    (direction: -1 | 1) => {
      setCursor((current) => {
        if (view === 'month') return addMonths(current, direction)
        if (view === 'week') return addWeeks(current, direction)
        if (view === 'day') return addDays(current, direction)
        return addDays(current, direction * 30)
      })
    },
    [view],
  )

  const title = useMemo(() => {
    if (view === 'month') return format(cursor, 'MMMM yyyy')
    if (view === 'day') return format(cursor, 'EEEE, d MMMM yyyy')
    if (view === 'week') {
      const start = startOfWeek(cursor, { weekStartsOn })
      const end = endOfWeek(cursor, { weekStartsOn })
      const sameMonth = start.getMonth() === end.getMonth()
      return `${format(start, 'd MMM')} – ${format(end, sameMonth ? 'd MMM yyyy' : 'd MMM yyyy')}`
    }
    return `${format(cursor, 'd MMM')} – ${format(addDays(cursor, 60), 'd MMM yyyy')}`
  }, [view, cursor, weekStartsOn])

  /* ---------------------------------- editing --------------------------------- */

  const defaultCategoryId = useMemo(
    () => categories.find((c) => !c.hidden)?.id ?? categories[0]?.id ?? 'cat_personal',
    [categories],
  )

  const openCreate = useCallback(
    (date: DateKey, hour?: number) => {
      setTarget({
        mode: 'create',
        draft: draftEvent({ date, categoryId: defaultCategoryId, hour }),
        isRecurring: false,
      })
    },
    [defaultCategoryId],
  )

  const openEdit = useCallback((occ: EventOccurrence) => {
    const { event } = occ
    setTarget({
      mode: 'edit',
      eventId: event.id,
      occurrenceDate: occ.date,
      isRecurring: Boolean(event.recurrence),
      draft: {
        title: event.title,
        notes: event.notes,
        location: event.location,
        categoryId: event.categoryId,
        allDay: event.allDay,
        // Show the times of the occurrence that was actually clicked.
        start: toLocalDateTime(occ.start),
        end: toLocalDateTime(occ.end),
        recurrence: event.recurrence,
        exceptions: event.exceptions,
        jobId: event.jobId,
      },
    })
  }, [])

  const handleSave = (draft: NewEvent, scope: EditScope) => {
    if (!target) return

    if (target.mode === 'create') {
      addEvent(draft)
      setTarget(null)
      return
    }

    const original = events.find((e) => e.id === target.eventId)
    if (!original) {
      setTarget(null)
      return
    }

    if (!original.recurrence || !target.occurrenceDate) {
      updateEvent(original.id, draft)
      setTarget(null)
      return
    }

    if (scope === 'occurrence') {
      const detachedId = detachOccurrence(original.id, target.occurrenceDate)
      if (detachedId) {
        updateEvent(detachedId, { ...draft, recurrence: null, exceptions: [] })
      }
      setTarget(null)
      return
    }

    // Series scope: moving one occurrence moves the whole series by that many days.
    const dayDelta = daysBetweenKeys(target.occurrenceDate, splitLocal(draft.start).date)
    const seriesStart = addDays(parseLocal(original.start), dayDelta)
    const durationMs = parseLocal(draft.end).getTime() - parseLocal(draft.start).getTime()
    const nextStart = joinLocal(toDateKey(seriesStart), splitLocal(draft.start).time)
    const nextEnd = toLocalDateTime(new Date(parseLocal(nextStart).getTime() + durationMs))

    updateEvent(original.id, { ...draft, start: nextStart, end: nextEnd })
    setTarget(null)
  }

  const handleDelete = (scope: EditScope) => {
    if (!target?.eventId) return
    if (target.isRecurring && scope === 'occurrence' && target.occurrenceDate) {
      deleteOccurrence(target.eventId, target.occurrenceDate)
      setTarget(null)
      return
    }
    if (target.isRecurring) {
      setPendingSeriesDelete(true)
      return
    }
    deleteEvent(target.eventId)
    setTarget(null)
  }

  /* -------------------------------- keyboard ---------------------------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (target) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      switch (e.key) {
        case 'ArrowLeft':
          step(-1)
          break
        case 'ArrowRight':
          step(1)
          break
        case 't':
        case 'T':
          setCursor(new Date())
          break
        case 'm':
        case 'M':
          setView('month')
          break
        case 'w':
        case 'W':
          setView('week')
          break
        case 'd':
        case 'D':
          setView('day')
          break
        case 'a':
        case 'A':
          setView('agenda')
          break
        case 'n':
        case 'N':
          openCreate(toDateKey(cursor))
          break
        case '/':
          e.preventDefault()
          searchRef.current?.focus()
          break
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [step, target, cursor, openCreate])

  /* ---------------------------------- render ---------------------------------- */

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => step(-1)} aria-label="Previous">
              <ChevronLeft size={18} />
            </Button>
            <Button size="icon" variant="ghost" onClick={() => step(1)} aria-label="Next">
              <ChevronRight size={18} />
            </Button>
            <Button size="sm" onClick={() => setCursor(new Date())} className="ml-1">
              Today
            </Button>
          </div>

          <h1 className="min-w-0 flex-1 truncate text-[17px] font-semibold tracking-tight">
            {title}
          </h1>

          <div className="relative hidden sm:block">
            <Search
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <TextInput
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search  /"
              className="h-9 w-44 pl-8"
            />
          </div>

          <Segmented value={view} options={VIEW_OPTIONS} onChange={setView} />

          <Button variant="primary" size="sm" onClick={() => openCreate(toDateKey(cursor))}>
            <CalendarPlus size={15} />
            New
          </Button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => toggleCategoryHidden(category.id)}
              aria-pressed={!category.hidden}
              title={category.hidden ? `Show ${category.name}` : `Hide ${category.name}`}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                category.hidden
                  ? 'border-line text-ink-muted opacity-60'
                  : 'border-line-strong text-ink-2',
              )}
            >
              <span
                aria-hidden
                className="h-2 w-2 rounded-full"
                style={{
                  background: category.hidden ? 'var(--ink-muted)' : slotColor(category.slot),
                }}
              />
              {category.name}
            </button>
          ))}
        </div>
      </header>

      {view === 'month' ? (
        <MonthView
          days={days}
          buckets={buckets}
          cursor={cursor}
          categories={categories}
          weekStartsOn={weekStartsOn}
          use24Hour={use24Hour}
          showWeekNumbers={settings.showWeekNumbers}
          onCreate={openCreate}
          onOpen={openEdit}
          onMove={shiftEvent}
          onShowDay={(date) => {
            setCursor(fromDateKey(date))
            setView('day')
          }}
        />
      ) : null}

      {view === 'week' || view === 'day' ? (
        <TimeGridView
          days={days}
          buckets={buckets}
          categories={categories}
          use24Hour={use24Hour}
          dayStartHour={settings.dayStartHour}
          dayEndHour={settings.dayEndHour}
          onCreate={openCreate}
          onOpen={openEdit}
        />
      ) : null}

      {view === 'agenda' ? (
        <AgendaView
          days={days}
          buckets={buckets}
          categories={categories}
          use24Hour={use24Hour}
          onOpen={openEdit}
          emptyAction={
            <Button variant="primary" size="sm" onClick={() => openCreate(toDateKey(cursor))}>
              <CalendarPlus size={15} />
              New entry
            </Button>
          }
        />
      ) : null}

      <EventEditor
        target={target}
        categories={categories}
        weekStartsOn={weekStartsOn}
        onClose={() => setTarget(null)}
        onSave={handleSave}
        onDelete={handleDelete}
      />

      <ConfirmDialog
        open={pendingSeriesDelete}
        title="Delete the whole series?"
        body="Every entry in this repeating series will be removed. This cannot be undone."
        confirmLabel="Delete series"
        onCancel={() => setPendingSeriesDelete(false)}
        onConfirm={() => {
          if (target?.eventId) deleteEvent(target.eventId)
          setPendingSeriesDelete(false)
          setTarget(null)
        }}
      />
    </div>
  )
}
