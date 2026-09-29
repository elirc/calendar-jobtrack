import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DateKey, JobApplication, JobStage, StageChange } from '@/types'
import { uid } from '@/lib/id'
import { todayKey } from '@/lib/date'

export type NewJob = Omit<JobApplication, 'id' | 'createdAt' | 'updatedAt' | 'history'>

interface JobStore {
  applications: JobApplication[]

  addApplication: (draft: NewJob) => string
  updateApplication: (id: string, patch: Partial<JobApplication>) => void
  /** Move an application to a new stage and record it in the history. */
  setStage: (id: string, stage: JobStage, opts?: { date?: DateKey; note?: string }) => void
  deleteApplication: (id: string) => void
  toggleStar: (id: string) => void
  addHistoryNote: (id: string, note: string, date?: DateKey) => void
  removeHistoryEntry: (id: string, entryId: string) => void

  replaceAll: (applications: JobApplication[]) => void
  clearAll: () => void
}

function stamp(): string {
  return new Date().toISOString()
}

export const emptyJob = (): NewJob => ({
  company: '',
  role: '',
  location: '',
  workMode: 'unknown',
  source: '',
  url: '',
  salaryMin: null,
  salaryMax: null,
  stage: 'applied',
  appliedDate: todayKey(),
  notes: '',
  tags: [],
  contact: '',
  starred: false,
})

export const useJobs = create<JobStore>()(
  persist(
    (set) => ({
      applications: [],

      addApplication: (draft) => {
        const id = uid('job')
        const now = stamp()
        const first: StageChange = {
          id: uid('sc'),
          stage: draft.stage,
          date: draft.appliedDate,
          note: 'Created',
        }
        set((s) => ({
          applications: [
            ...s.applications,
            { ...draft, id, history: [first], createdAt: now, updatedAt: now },
          ],
        }))
        return id
      },

      updateApplication: (id, patch) =>
        set((s) => ({
          applications: s.applications.map((a) =>
            a.id === id ? { ...a, ...patch, id, updatedAt: stamp() } : a,
          ),
        })),

      setStage: (id, stage, opts) =>
        set((s) => ({
          applications: s.applications.map((a) => {
            if (a.id !== id || a.stage === stage) return a
            const entry: StageChange = {
              id: uid('sc'),
              stage,
              date: opts?.date ?? todayKey(),
              note: opts?.note ?? '',
            }
            return {
              ...a,
              stage,
              history: [...a.history, entry].sort((x, y) => x.date.localeCompare(y.date)),
              updatedAt: stamp(),
            }
          }),
        })),

      deleteApplication: (id) =>
        set((s) => ({ applications: s.applications.filter((a) => a.id !== id) })),

      toggleStar: (id) =>
        set((s) => ({
          applications: s.applications.map((a) =>
            a.id === id ? { ...a, starred: !a.starred, updatedAt: stamp() } : a,
          ),
        })),

      addHistoryNote: (id, note, date) =>
        set((s) => ({
          applications: s.applications.map((a) =>
            a.id === id
              ? {
                  ...a,
                  history: [
                    ...a.history,
                    { id: uid('sc'), stage: a.stage, date: date ?? todayKey(), note },
                  ].sort((x, y) => x.date.localeCompare(y.date)),
                  updatedAt: stamp(),
                }
              : a,
          ),
        })),

      removeHistoryEntry: (id, entryId) =>
        set((s) => ({
          applications: s.applications.map((a) =>
            a.id === id
              ? {
                  ...a,
                  // Never let the history go empty — it anchors the timeline.
                  history:
                    a.history.length > 1 ? a.history.filter((h) => h.id !== entryId) : a.history,
                  updatedAt: stamp(),
                }
              : a,
          ),
        })),

      replaceAll: (applications) => set({ applications }),
      clearAll: () => set({ applications: [] }),
    }),
    {
      name: 'questboard.jobs.v1',
      version: 1,
      partialize: (s) => ({ applications: s.applications }),
    },
  ),
)
