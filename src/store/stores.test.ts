import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES, draftEvent, useCalendar } from './calendar'
import { emptyJob, useJobs } from './jobs'
import { makeEvent } from '@/test/factories'

beforeEach(() => {
  useCalendar.setState({ events: [], categories: DEFAULT_CATEGORIES })
  useJobs.setState({ applications: [] })
})

describe('calendar store', () => {
  it('adds an event and stamps it', () => {
    const id = useCalendar.getState().addEvent(
      draftEvent({ date: '2026-07-15', categoryId: 'cat_personal', hour: 9 }),
    )

    const event = useCalendar.getState().events.find((e) => e.id === id)!
    expect(event.start).toBe('2026-07-15T09:00')
    expect(event.end).toBe('2026-07-15T10:00')
    expect(event.createdAt).not.toBe('')
  })

  it('builds an all-day draft spanning the whole day', () => {
    const draft = draftEvent({ date: '2026-07-15', categoryId: 'cat_personal', allDay: true })
    expect(draft.start).toBe('2026-07-15T00:00')
    expect(draft.end).toBe('2026-07-15T23:59')
  })

  it('records a deleted occurrence as an exception rather than removing the series', () => {
    const id = useCalendar.getState().addEvent(
      makeEvent({ recurrence: { freq: 'daily', interval: 1, byWeekday: [], until: null } }),
    )

    useCalendar.getState().deleteOccurrence(id, '2026-07-03')

    const event = useCalendar.getState().events.find((e) => e.id === id)!
    expect(event.exceptions).toEqual(['2026-07-03'])
    expect(useCalendar.getState().events).toHaveLength(1)
  })

  it('does not add the same exception twice', () => {
    const id = useCalendar.getState().addEvent(
      makeEvent({ recurrence: { freq: 'daily', interval: 1, byWeekday: [], until: null } }),
    )

    useCalendar.getState().deleteOccurrence(id, '2026-07-03')
    useCalendar.getState().deleteOccurrence(id, '2026-07-03')

    expect(useCalendar.getState().events[0].exceptions).toEqual(['2026-07-03'])
  })

  it('detaches one occurrence into a standalone event', () => {
    const id = useCalendar.getState().addEvent(
      makeEvent({
        start: '2026-07-01T14:00',
        end: '2026-07-01T15:30',
        recurrence: { freq: 'daily', interval: 1, byWeekday: [], until: null },
      }),
    )

    const detachedId = useCalendar.getState().detachOccurrence(id, '2026-07-05')

    const events = useCalendar.getState().events
    const series = events.find((e) => e.id === id)!
    const detached = events.find((e) => e.id === detachedId)!

    expect(series.exceptions).toEqual(['2026-07-05'])
    expect(detached.recurrence).toBeNull()
    expect(detached.start).toBe('2026-07-05T14:00')
    expect(detached.end).toBe('2026-07-05T15:30')
    expect(detached.detachedFrom).toEqual({ seriesId: id, date: '2026-07-05' })
  })

  it('refuses to detach an occurrence of a non-recurring event', () => {
    const id = useCalendar.getState().addEvent(makeEvent())
    expect(useCalendar.getState().detachOccurrence(id, '2026-07-01')).toBeNull()
  })

  it('shifts an event by whole days, keeping the time of day', () => {
    const id = useCalendar.getState().addEvent(
      makeEvent({ start: '2026-07-01T09:30', end: '2026-07-01T10:30' }),
    )

    useCalendar.getState().shiftEvent(id, 3)

    const event = useCalendar.getState().events[0]
    expect(event.start).toBe('2026-07-04T09:30')
    expect(event.end).toBe('2026-07-04T10:30')
    expect(event.id).toBe(id)
  })

  it('moves orphaned events when a category is deleted', () => {
    useCalendar.getState().addEvent(makeEvent({ categoryId: 'cat_work' }))

    useCalendar.getState().deleteCategory('cat_work')

    expect(useCalendar.getState().categories.some((c) => c.id === 'cat_work')).toBe(false)
    expect(useCalendar.getState().events[0].categoryId).toBe('cat_personal')
  })

  it('keeps the last category rather than leaving events homeless', () => {
    useCalendar.setState({ categories: [DEFAULT_CATEGORIES[0]] })

    useCalendar.getState().deleteCategory('cat_personal')

    expect(useCalendar.getState().categories).toHaveLength(1)
  })

  it('removes calendar entries created from a deleted application', () => {
    useCalendar.getState().addEvent(makeEvent({ jobId: 'job_1' }))
    useCalendar.getState().addEvent(makeEvent())

    useCalendar.getState().removeEventsForJob('job_1')

    expect(useCalendar.getState().events).toHaveLength(1)
  })
})

describe('jobs store', () => {
  it('seeds the history with the creation entry', () => {
    const id = useJobs.getState().addApplication({
      ...emptyJob(),
      company: 'Acme',
      appliedDate: '2026-07-10',
    })

    const app = useJobs.getState().applications.find((a) => a.id === id)!
    expect(app.history).toHaveLength(1)
    expect(app.history[0]).toMatchObject({ stage: 'applied', date: '2026-07-10' })
  })

  it('appends a history entry when the stage moves', () => {
    const id = useJobs.getState().addApplication({ ...emptyJob(), appliedDate: '2026-07-10' })

    useJobs.getState().setStage(id, 'interview', { date: '2026-07-20', note: 'Booked' })

    const app = useJobs.getState().applications[0]
    expect(app.stage).toBe('interview')
    expect(app.history).toHaveLength(2)
    expect(app.history[1]).toMatchObject({ stage: 'interview', date: '2026-07-20', note: 'Booked' })
  })

  it('keeps the history in date order', () => {
    const id = useJobs.getState().addApplication({ ...emptyJob(), appliedDate: '2026-07-10' })

    useJobs.getState().setStage(id, 'interview', { date: '2026-07-20' })
    useJobs.getState().addHistoryNote(id, 'Chased', '2026-07-15')

    const dates = useJobs.getState().applications[0].history.map((h) => h.date)
    expect(dates).toEqual([...dates].sort())
  })

  it('ignores a move to the stage it is already in', () => {
    const id = useJobs.getState().addApplication({ ...emptyJob(), stage: 'applied' })

    useJobs.getState().setStage(id, 'applied')

    expect(useJobs.getState().applications[0].history).toHaveLength(1)
  })

  it('never empties the history', () => {
    const id = useJobs.getState().addApplication(emptyJob())
    const entryId = useJobs.getState().applications[0].history[0].id

    useJobs.getState().removeHistoryEntry(id, entryId)

    expect(useJobs.getState().applications[0].history).toHaveLength(1)
  })

  it('deletes an application', () => {
    const id = useJobs.getState().addApplication(emptyJob())
    useJobs.getState().deleteApplication(id)
    expect(useJobs.getState().applications).toHaveLength(0)
  })
})
