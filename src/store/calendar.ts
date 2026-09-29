import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CalendarEvent, Category, DateKey, Recurrence } from '@/types'
import { uid } from '@/lib/id'
import { parseLocal, toLocalDateTime } from '@/lib/date'

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat_personal', name: 'Personal', slot: 1, hidden: false },
  { id: 'cat_work', name: 'Work', slot: 2, hidden: false },
  { id: 'cat_jobhunt', name: 'Job hunt', slot: 3, hidden: false },
  { id: 'cat_health', name: 'Health', slot: 4, hidden: false },
  { id: 'cat_learning', name: 'Learning', slot: 7, hidden: false },
]

export type NewEvent = Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>

interface CalendarStore {
  events: CalendarEvent[]
  categories: Category[]

  addEvent: (draft: NewEvent) => string
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void
  deleteEvent: (id: string) => void
  /** Remove a single occurrence from a recurring series. */
  deleteOccurrence: (seriesId: string, date: DateKey) => void
  /**
   * Split one occurrence out of its series so it can be edited alone.
   * Returns the id of the new standalone event.
   */
  detachOccurrence: (seriesId: string, date: DateKey) => string | null
  /** Move an event (and its series) by a whole number of days. */
  shiftEvent: (id: string, days: number) => void

  addCategory: (name: string, slot: number) => string
  updateCategory: (id: string, patch: Partial<Category>) => void
  /** Deletes the category and reassigns its events to `fallbackId`. */
  deleteCategory: (id: string) => void
  toggleCategoryHidden: (id: string) => void

  removeEventsForJob: (jobId: string) => void
  replaceAll: (data: { events: CalendarEvent[]; categories: Category[] }) => void
  clearAll: () => void
}

function stamp(): string {
  return new Date().toISOString()
}

/** Shift a local datetime string by whole days, preserving wall-clock time. */
function shiftLocal(value: string, days: number): string {
  const d = parseLocal(value)
  d.setDate(d.getDate() + days)
  return toLocalDateTime(d)
}

export const useCalendar = create<CalendarStore>()(
  persist(
    (set, get) => ({
      events: [],
      categories: DEFAULT_CATEGORIES,

      addEvent: (draft) => {
        const id = uid('evt')
        const now = stamp()
        set((s) => ({ events: [...s.events, { ...draft, id, createdAt: now, updatedAt: now }] }))
        return id
      },

      updateEvent: (id, patch) =>
        set((s) => ({
          events: s.events.map((e) => (e.id === id ? { ...e, ...patch, id, updatedAt: stamp() } : e)),
        })),

      deleteEvent: (id) => set((s) => ({ events: s.events.filter((e) => e.id !== id) })),

      deleteOccurrence: (seriesId, date) =>
        set((s) => ({
          events: s.events.map((e) =>
            e.id === seriesId && !e.exceptions.includes(date)
              ? { ...e, exceptions: [...e.exceptions, date], updatedAt: stamp() }
              : e,
          ),
        })),

      detachOccurrence: (seriesId, date) => {
        const series = get().events.find((e) => e.id === seriesId)
        if (!series || !series.recurrence) return null

        // Rebuild this occurrence's own start/end from the series time-of-day.
        const seriesStart = parseLocal(series.start)
        const seriesEnd = parseLocal(series.end)
        const durationMs = seriesEnd.getTime() - seriesStart.getTime()
        const [y, m, d] = date.split('-').map(Number)
        const occStart = new Date(y, m - 1, d, seriesStart.getHours(), seriesStart.getMinutes())
        const occEnd = new Date(occStart.getTime() + durationMs)

        const id = uid('evt')
        const now = stamp()
        const detached: CalendarEvent = {
          ...series,
          id,
          start: toLocalDateTime(occStart),
          end: toLocalDateTime(occEnd),
          recurrence: null,
          exceptions: [],
          detachedFrom: { seriesId, date },
          createdAt: now,
          updatedAt: now,
        }

        set((s) => ({
          events: [
            ...s.events.map((e) =>
              e.id === seriesId && !e.exceptions.includes(date)
                ? { ...e, exceptions: [...e.exceptions, date], updatedAt: now }
                : e,
            ),
            detached,
          ],
        }))
        return id
      },

      shiftEvent: (id, days) =>
        set((s) => ({
          events: s.events.map((e) =>
            e.id === id
              ? {
                  ...e,
                  start: shiftLocal(e.start, days),
                  end: shiftLocal(e.end, days),
                  updatedAt: stamp(),
                }
              : e,
          ),
        })),

      addCategory: (name, slot) => {
        const id = uid('cat')
        set((s) => ({ categories: [...s.categories, { id, name, slot, hidden: false }] }))
        return id
      },

      updateCategory: (id, patch) =>
        set((s) => ({
          categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch, id } : c)),
        })),

      deleteCategory: (id) =>
        set((s) => {
          if (s.categories.length <= 1) return s
          const fallback = s.categories.find((c) => c.id !== id)!
          return {
            categories: s.categories.filter((c) => c.id !== id),
            events: s.events.map((e) =>
              e.categoryId === id ? { ...e, categoryId: fallback.id, updatedAt: stamp() } : e,
            ),
          }
        }),

      toggleCategoryHidden: (id) =>
        set((s) => ({
          categories: s.categories.map((c) => (c.id === id ? { ...c, hidden: !c.hidden } : c)),
        })),

      removeEventsForJob: (jobId) =>
        set((s) => ({ events: s.events.filter((e) => e.jobId !== jobId) })),

      replaceAll: ({ events, categories }) =>
        set({ events, categories: categories.length ? categories : DEFAULT_CATEGORIES }),

      clearAll: () => set({ events: [], categories: DEFAULT_CATEGORIES }),
    }),
    {
      name: 'questboard.calendar.v1',
      version: 1,
      partialize: (s) => ({ events: s.events, categories: s.categories }),
    },
  ),
)

/** Build a blank event on a given day, honouring a click target hour. */
export function draftEvent(opts: {
  date: DateKey
  categoryId: string
  hour?: number
  allDay?: boolean
}): NewEvent {
  const [y, m, d] = opts.date.split('-').map(Number)
  const hour = opts.hour ?? 9
  const start = new Date(y, m - 1, d, hour, 0)
  const end = new Date(start.getTime() + 60 * 60_000)
  const allDay = opts.allDay ?? false

  return {
    title: '',
    notes: '',
    location: '',
    categoryId: opts.categoryId,
    allDay,
    start: allDay ? `${opts.date}T00:00` : toLocalDateTime(start),
    end: allDay ? `${opts.date}T23:59` : toLocalDateTime(end),
    recurrence: null,
    exceptions: [],
  }
}

export const DEFAULT_RECURRENCE: Recurrence = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [],
  until: null,
}
