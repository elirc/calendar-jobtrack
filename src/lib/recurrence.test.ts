import { describe, expect, it } from 'vitest'
import { expandEvents, occurrencesByDay, spansWholeDay } from './recurrence'
import { dateKeyRange, fromDateKey } from './date'
import { makeEvent } from '@/test/factories'

const range = (from: string, to: string) => ({
  start: fromDateKey(from),
  end: fromDateKey(to),
})

describe('expandEvents', () => {
  it('returns a one-off event that overlaps the window', () => {
    const event = makeEvent({ start: '2026-07-05T09:00', end: '2026-07-05T10:00' })
    const { start, end } = range('2026-07-01', '2026-07-31')

    const result = expandEvents([event], start, end, 0)

    expect(result).toHaveLength(1)
    expect(result[0].date).toBe('2026-07-05')
  })

  it('excludes a one-off event outside the window', () => {
    const event = makeEvent({ start: '2026-06-05T09:00', end: '2026-06-05T10:00' })
    const { start, end } = range('2026-07-01', '2026-07-31')

    expect(expandEvents([event], start, end, 0)).toHaveLength(0)
  })

  it('expands a daily series honouring the interval', () => {
    const event = makeEvent({
      start: '2026-07-01T09:00',
      end: '2026-07-01T10:00',
      recurrence: { freq: 'daily', interval: 2, byWeekday: [], until: null },
    })
    const { start, end } = range('2026-07-01', '2026-07-10')

    const dates = expandEvents([event], start, end, 0).map((o) => o.date)

    expect(dates).toEqual([
      '2026-07-01',
      '2026-07-03',
      '2026-07-05',
      '2026-07-07',
      '2026-07-09',
    ])
  })

  it('expands a weekly series onto only the selected weekdays', () => {
    const event = makeEvent({
      start: '2026-07-01T09:00',
      end: '2026-07-01T10:00',
      // Mondays and Wednesdays.
      recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3], until: null },
    })
    const { start, end } = range('2026-07-01', '2026-07-31')

    const days = expandEvents([event], start, end, 0).map((o) => fromDateKey(o.date).getDay())

    expect(days.length).toBeGreaterThan(4)
    expect(new Set(days)).toEqual(new Set([1, 3]))
  })

  it('stops a series at its until date', () => {
    const event = makeEvent({
      start: '2026-07-01T09:00',
      end: '2026-07-01T10:00',
      recurrence: { freq: 'daily', interval: 1, byWeekday: [], until: '2026-07-04' },
    })
    const { start, end } = range('2026-07-01', '2026-07-31')

    const dates = expandEvents([event], start, end, 0).map((o) => o.date)

    expect(dates).toEqual(['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04'])
  })

  it('skips occurrences listed as exceptions', () => {
    const event = makeEvent({
      start: '2026-07-01T09:00',
      end: '2026-07-01T10:00',
      recurrence: { freq: 'daily', interval: 1, byWeekday: [], until: '2026-07-05' },
      exceptions: ['2026-07-03'],
    })
    const { start, end } = range('2026-07-01', '2026-07-31')

    const dates = expandEvents([event], start, end, 0).map((o) => o.date)

    expect(dates).not.toContain('2026-07-03')
    expect(dates).toHaveLength(4)
  })

  it('skips months that are too short for a monthly series', () => {
    const event = makeEvent({
      start: '2026-01-31T09:00',
      end: '2026-01-31T10:00',
      recurrence: { freq: 'monthly', interval: 1, byWeekday: [], until: null },
    })
    const { start, end } = range('2026-01-01', '2026-06-30')

    const dates = expandEvents([event], start, end, 0).map((o) => o.date)

    expect(dates).toEqual(['2026-01-31', '2026-03-31', '2026-05-31'])
  })

  it('keeps the time of day when expanding a series', () => {
    const event = makeEvent({
      start: '2026-07-01T14:30',
      end: '2026-07-01T15:45',
      recurrence: { freq: 'daily', interval: 1, byWeekday: [], until: '2026-07-02' },
    })
    const { start, end } = range('2026-07-01', '2026-07-05')

    const [, second] = expandEvents([event], start, end, 0)

    expect(second.start.getHours()).toBe(14)
    expect(second.start.getMinutes()).toBe(30)
    expect(second.end.getHours()).toBe(15)
    expect(second.end.getMinutes()).toBe(45)
  })

  it('sorts all-day entries ahead of timed ones', () => {
    const timed = makeEvent({ start: '2026-07-05T08:00', end: '2026-07-05T09:00' })
    const allDay = makeEvent({ allDay: true, start: '2026-07-05T00:00', end: '2026-07-05T23:59' })
    const { start, end } = range('2026-07-01', '2026-07-31')

    const result = expandEvents([timed, allDay], start, end, 0)

    expect(result[0].event.allDay).toBe(true)
  })
})

describe('occurrencesByDay', () => {
  it('places a multi-day entry on every day it touches', () => {
    const event = makeEvent({
      allDay: true,
      start: '2026-07-10T00:00',
      end: '2026-07-12T23:59',
    })
    const days = dateKeyRange(fromDateKey('2026-07-08'), fromDateKey('2026-07-14'))
    const occurrences = expandEvents([event], fromDateKey('2026-07-08'), fromDateKey('2026-07-14'), 0)

    const buckets = occurrencesByDay(occurrences, days)

    expect(buckets.get('2026-07-09')).toHaveLength(0)
    expect(buckets.get('2026-07-10')).toHaveLength(1)
    expect(buckets.get('2026-07-11')).toHaveLength(1)
    expect(buckets.get('2026-07-12')).toHaveLength(1)
    expect(buckets.get('2026-07-13')).toHaveLength(0)
  })

  it('reports a full-day span for the middle day of a multi-day entry', () => {
    const event = makeEvent({
      allDay: true,
      start: '2026-07-10T00:00',
      end: '2026-07-12T23:59',
    })
    const [occurrence] = expandEvents(
      [event],
      fromDateKey('2026-07-08'),
      fromDateKey('2026-07-14'),
      0,
    )

    expect(spansWholeDay(occurrence, '2026-07-11')).toBe(true)
  })
})
