import {
  addDays,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  differenceInCalendarWeeks,
  differenceInCalendarYears,
  endOfDay,
  getDate,
  getDay,
  getMonth,
  startOfDay,
} from 'date-fns'
import type { CalendarEvent, DateKey, EventOccurrence } from '@/types'
import { fromDateKey, parseLocal, toDateKey } from './date'

/** Safety valve so a pathological range can never spin the UI. */
const MAX_DAYS_SCANNED = 4000

/** Does a recurring series place an occurrence on `day`? */
export function matchesRecurrence(
  event: CalendarEvent,
  day: Date,
  weekStartsOn: 0 | 1,
): boolean {
  const rule = event.recurrence
  if (!rule) return false

  const seriesStart = startOfDay(parseLocal(event.start))
  const target = startOfDay(day)
  if (target.getTime() < seriesStart.getTime()) return false
  if (rule.until && target.getTime() > startOfDay(fromDateKey(rule.until)).getTime()) return false

  const interval = Math.max(1, rule.interval)

  switch (rule.freq) {
    case 'daily':
      return differenceInCalendarDays(target, seriesStart) % interval === 0

    case 'weekly': {
      const days = rule.byWeekday.length ? rule.byWeekday : [getDay(seriesStart)]
      if (!days.includes(getDay(target))) return false
      return differenceInCalendarWeeks(target, seriesStart, { weekStartsOn }) % interval === 0
    }

    case 'monthly':
      // A series on the 31st simply skips months that are too short.
      return (
        getDate(target) === getDate(seriesStart) &&
        differenceInCalendarMonths(target, seriesStart) % interval === 0
      )

    case 'yearly':
      return (
        getDate(target) === getDate(seriesStart) &&
        getMonth(target) === getMonth(seriesStart) &&
        differenceInCalendarYears(target, seriesStart) % interval === 0
      )
  }
}

/**
 * Place every event that overlaps `[rangeStart, rangeEnd]` onto concrete dates.
 * Recurring series are expanded; `exceptions` (deleted or detached occurrences)
 * are skipped.
 */
export function expandEvents(
  events: CalendarEvent[],
  rangeStart: Date,
  rangeEnd: Date,
  weekStartsOn: 0 | 1,
): EventOccurrence[] {
  const out: EventOccurrence[] = []
  const windowStart = startOfDay(rangeStart)
  const windowEnd = endOfDay(rangeEnd)

  for (const event of events) {
    const start = parseLocal(event.start)
    const end = parseLocal(event.end)
    const durationMs = Math.max(0, end.getTime() - start.getTime())

    if (!event.recurrence) {
      if (end.getTime() >= windowStart.getTime() && start.getTime() <= windowEnd.getTime()) {
        out.push({ key: `${event.id}::${toDateKey(start)}`, event, date: toDateKey(start), start, end })
      }
      continue
    }

    // A long occurrence can start before the window and still land inside it.
    const spanDays = Math.ceil(durationMs / 86_400_000)
    const seriesStart = startOfDay(start)
    let cursor = addDays(windowStart, -spanDays)
    if (cursor.getTime() < seriesStart.getTime()) cursor = seriesStart

    let lastDay = startOfDay(windowEnd)
    if (event.recurrence.until) {
      const until = startOfDay(fromDateKey(event.recurrence.until))
      if (until.getTime() < lastDay.getTime()) lastDay = until
    }

    const exceptions = new Set(event.exceptions)
    const totalDays = differenceInCalendarDays(lastDay, cursor)
    const scan = Math.min(totalDays, MAX_DAYS_SCANNED)

    for (let i = 0; i <= scan; i++) {
      const day = addDays(cursor, i)
      if (!matchesRecurrence(event, day, weekStartsOn)) continue

      const date = toDateKey(day)
      if (exceptions.has(date)) continue

      const occStart = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        start.getHours(),
        start.getMinutes(),
        0,
        0,
      )
      const occEnd = new Date(occStart.getTime() + durationMs)
      if (occEnd.getTime() < windowStart.getTime() || occStart.getTime() > windowEnd.getTime()) continue

      out.push({ key: `${event.id}::${date}`, event, date, start: occStart, end: occEnd })
    }
  }

  return out.sort(compareOccurrences)
}

/** All-day entries lead the day, then chronological, then stable by title. */
export function compareOccurrences(a: EventOccurrence, b: EventOccurrence): number {
  if (a.event.allDay !== b.event.allDay) return a.event.allDay ? -1 : 1
  const byStart = a.start.getTime() - b.start.getTime()
  if (byStart !== 0) return byStart
  return a.event.title.localeCompare(b.event.title)
}

/**
 * Bucket occurrences by day. A multi-day entry appears under every day it
 * touches, so a week-long trip shows up all week rather than only on day one.
 */
export function occurrencesByDay(
  occurrences: EventOccurrence[],
  days: DateKey[],
): Map<DateKey, EventOccurrence[]> {
  const buckets = new Map<DateKey, EventOccurrence[]>()
  for (const day of days) buckets.set(day, [])

  for (const occ of occurrences) {
    let cursor = startOfDay(occ.start)
    const last = startOfDay(occ.end)
    // Guard against a corrupt end date producing an unbounded loop.
    for (let i = 0; i <= MAX_DAYS_SCANNED; i++) {
      const key = toDateKey(cursor)
      const bucket = buckets.get(key)
      if (bucket) bucket.push(occ)
      if (cursor.getTime() >= last.getTime()) break
      cursor = addDays(cursor, 1)
    }
  }

  for (const bucket of buckets.values()) bucket.sort(compareOccurrences)
  return buckets
}

/** True when the occurrence covers the whole of `day` (used for multi-day chips). */
export function spansWholeDay(occ: EventOccurrence, day: DateKey): boolean {
  const dayStart = fromDateKey(day)
  const dayEnd = endOfDay(dayStart)
  return occ.start.getTime() <= dayStart.getTime() && occ.end.getTime() >= dayEnd.getTime()
}
