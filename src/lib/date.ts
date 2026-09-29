import {
  addDays,
  differenceInCalendarDays,
  format,
  isSameDay,
  parse,
  parseISO,
  startOfDay,
} from 'date-fns'
import type { DateKey, LocalDateTime } from '@/types'

/* Everything in this app is stored as a *local* wall-clock string with no
   timezone. A calendar entry made at 9am should stay at 9am regardless of where
   the machine is, so UTC never enters the picture. */

export function toDateKey(date: Date): DateKey {
  return format(date, 'yyyy-MM-dd')
}

export function fromDateKey(key: DateKey): Date {
  return parse(key, 'yyyy-MM-dd', new Date())
}

export function toLocalDateTime(date: Date): LocalDateTime {
  return format(date, "yyyy-MM-dd'T'HH:mm")
}

export function parseLocal(value: LocalDateTime): Date {
  return parseISO(value)
}

export function todayKey(): DateKey {
  return toDateKey(new Date())
}

/** Split a local datetime into the parts the `<input type="date|time">` pair needs. */
export function splitLocal(value: LocalDateTime): { date: DateKey; time: string } {
  const d = parseLocal(value)
  return { date: toDateKey(d), time: format(d, 'HH:mm') }
}

export function joinLocal(date: DateKey, time: string): LocalDateTime {
  return `${date}T${time.length === 5 ? time : '00:00'}`
}

export function formatTime(date: Date, use24Hour: boolean): string {
  return use24Hour ? format(date, 'HH:mm') : format(date, 'h:mmaaa').replace(':00', '')
}

export function formatHourLabel(hour: number, use24Hour: boolean): string {
  if (use24Hour) return `${String(hour).padStart(2, '0')}:00`
  if (hour === 0) return '12am'
  if (hour === 12) return '12pm'
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`
}

export function formatEventRange(start: Date, end: Date, allDay: boolean, use24Hour: boolean): string {
  if (allDay) {
    return isSameDay(start, end)
      ? 'All day'
      : `All day · ${format(start, 'MMM d')} – ${format(end, 'MMM d')}`
  }
  const sameDay = isSameDay(start, end)
  const left = formatTime(start, use24Hour)
  const right = formatTime(end, use24Hour)
  return sameDay ? `${left} – ${right}` : `${format(start, 'MMM d')} ${left} – ${format(end, 'MMM d')} ${right}`
}

/** "in 3 days" / "today" / "6 days ago", relative to the start of each day. */
export function relativeDayLabel(target: Date, from: Date = new Date()): string {
  const diff = differenceInCalendarDays(startOfDay(target), startOfDay(from))
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff === -1) return 'yesterday'
  if (diff > 0) return `in ${diff} days`
  return `${Math.abs(diff)} days ago`
}

export function daysBetweenKeys(a: DateKey, b: DateKey): number {
  return differenceInCalendarDays(fromDateKey(b), fromDateKey(a))
}

/** Inclusive list of DateKeys from `start` to `end`. */
export function dateKeyRange(start: Date, end: Date): DateKey[] {
  const out: DateKey[] = []
  const total = differenceInCalendarDays(startOfDay(end), startOfDay(start))
  for (let i = 0; i <= total; i++) out.push(toDateKey(addDays(start, i)))
  return out
}

export function minutesIntoDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes()
}

/** Clamp a datetime so `end` is never before `start`. */
export function ensureAfter(start: LocalDateTime, end: LocalDateTime, minMinutes = 15): LocalDateTime {
  const s = parseLocal(start)
  const e = parseLocal(end)
  if (e.getTime() > s.getTime()) return end
  return toLocalDateTime(new Date(s.getTime() + minMinutes * 60_000))
}
