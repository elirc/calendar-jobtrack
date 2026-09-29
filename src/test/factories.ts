import type { CalendarEvent, JobApplication, JobStage, StageChange } from '@/types'

let counter = 0
const nextId = (prefix: string) => `${prefix}_${++counter}`

export function makeEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: nextId('evt'),
    title: 'Test entry',
    notes: '',
    location: '',
    categoryId: 'cat_personal',
    allDay: false,
    start: '2026-07-01T09:00',
    end: '2026-07-01T10:00',
    recurrence: null,
    exceptions: [],
    createdAt: '2026-07-01T00:00:00.000Z',
    updatedAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

export function makeApplication(overrides: Partial<JobApplication> = {}): JobApplication {
  const appliedDate = overrides.appliedDate ?? '2026-07-01'
  const stage: JobStage = overrides.stage ?? 'applied'
  const history: StageChange[] = overrides.history ?? [
    { id: nextId('sc'), stage: 'applied', date: appliedDate, note: 'Created' },
  ]

  return {
    id: nextId('job'),
    company: 'Acme',
    role: 'Engineer',
    location: 'Remote',
    workMode: 'remote',
    source: 'LinkedIn',
    url: '',
    salaryMin: null,
    salaryMax: null,
    stage,
    appliedDate,
    notes: '',
    tags: [],
    contact: '',
    history,
    starred: false,
    createdAt: `${appliedDate}T00:00:00.000Z`,
    updatedAt: `${appliedDate}T00:00:00.000Z`,
    ...overrides,
  }
}

/** Build a history chain that walks through the given stages on given dates. */
export function historyOf(entries: [JobStage, string][]): StageChange[] {
  return entries.map(([stage, date]) => ({
    id: nextId('sc'),
    stage,
    date,
    note: '',
  }))
}
