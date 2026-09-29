import { addDays, subDays } from 'date-fns'
import type { CalendarEvent, JobApplication, JobStage, StageChange, WorkMode } from '@/types'
import { uid } from './id'
import { toDateKey, toLocalDateTime } from './date'

/** Deterministic PRNG so the sample set is the same every time it is loaded. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const COMPANIES = [
  'Northwind Labs', 'Baseline', 'Coppergate', 'Meridian Health', 'Fathom',
  'Orbital Systems', 'Larkspur', 'Tidewater', 'Kestrel Digital', 'Bramble',
  'Halcyon Group', 'Ironwood', 'Pixelforge', 'Quarry Analytics', 'Sablefish',
  'Verdant', 'Waypoint', 'Yarrow Tech', 'Zenith Rail', 'Ashgrove',
  'Bluepeak', 'Cinder', 'Driftwood', 'Elmpath', 'Foxglove Media',
]

const ROLES = [
  'Frontend Engineer', 'Full-stack Developer', 'Backend Engineer', 'React Developer',
  'Software Engineer II', 'Platform Engineer', 'TypeScript Engineer', 'Product Engineer',
]

const SOURCES = ['LinkedIn', 'Indeed', 'Company site', 'Referral', 'Recruiter', 'Otta']
const LOCATIONS = ['Manchester', 'London', 'Leeds', 'Bristol', 'Remote (UK)', 'Edinburgh']
const MODES: WorkMode[] = ['remote', 'hybrid', 'onsite', 'remote', 'hybrid']
const TAG_POOL = ['typescript', 'react', 'startup', 'fintech', 'health', 'dream-job', 'agency']

interface Outcome {
  stage: JobStage
  path: JobStage[]
  weight: number
}

/** Realistic-ish outcome mix: most applications simply go quiet. */
const OUTCOMES: Outcome[] = [
  { stage: 'applied', path: [], weight: 30 },
  { stage: 'rejected', path: ['rejected'], weight: 22 },
  { stage: 'ghosted', path: [], weight: 14 },
  { stage: 'screening', path: ['screening'], weight: 10 },
  { stage: 'rejected', path: ['screening', 'rejected'], weight: 8 },
  { stage: 'interview', path: ['screening', 'interview'], weight: 8 },
  { stage: 'rejected', path: ['screening', 'interview', 'rejected'], weight: 4 },
  { stage: 'offer', path: ['screening', 'interview', 'offer'], weight: 2 },
  { stage: 'wishlist', path: [], weight: 2 },
]

export interface DemoData {
  applications: JobApplication[]
  events: CalendarEvent[]
}

/**
 * Build a believable five-month history so the stats, streaks and badges have
 * something to show. Weekends are deliberately quiet and effort ramps up in
 * recent weeks — a flat random spread makes every chart look the same.
 */
export function buildDemoData(seed = 20260731): DemoData {
  const random = mulberry32(seed)
  const pick = <T,>(list: T[]): T => list[Math.floor(random() * list.length)]

  const today = new Date()
  const applications: JobApplication[] = []
  const totalWeight = OUTCOMES.reduce((sum, o) => sum + o.weight, 0)

  for (let daysAgo = 150; daysAgo >= 0; daysAgo--) {
    const date = subDays(today, daysAgo)
    const weekday = date.getDay()

    // Weekends are quiet; the last six weeks are the busiest stretch.
    const isWeekend = weekday === 0 || weekday === 6
    const intensity = daysAgo < 42 ? 1 : daysAgo < 90 ? 0.6 : 0.35
    const base = isWeekend ? 0.15 : 1
    const roll = random()
    let count = 0
    if (roll < 0.32 * base * intensity) count = 1
    if (roll < 0.2 * base * intensity) count = 2
    if (roll < 0.09 * base * intensity) count = 3
    if (roll < 0.03 * base * intensity) count = 4

    for (let i = 0; i < count; i++) {
      const appliedDate = toDateKey(date)

      let ticket = random() * totalWeight
      let outcome = OUTCOMES[0]
      for (const candidate of OUTCOMES) {
        ticket -= candidate.weight
        if (ticket <= 0) {
          outcome = candidate
          break
        }
      }

      // A very recent application has not had time to progress.
      if (daysAgo < 7 && outcome.path.length > 0) outcome = OUTCOMES[0]

      const history: StageChange[] = [
        { id: uid('sc'), stage: outcome.path.length ? 'applied' : outcome.stage, date: appliedDate, note: 'Created' },
      ]

      let cursor = date
      for (const stage of outcome.path) {
        cursor = addDays(cursor, 3 + Math.floor(random() * 12))
        if (cursor > today) break
        history.push({
          id: uid('sc'),
          stage,
          date: toDateKey(cursor),
          note: stage === 'rejected' ? 'Rejection email' : 'Moved forward',
        })
      }

      const reached = history[history.length - 1].stage
      const salaryBase = 45 + Math.floor(random() * 6) * 5

      applications.push({
        id: uid('job'),
        company: pick(COMPANIES),
        role: pick(ROLES),
        location: pick(LOCATIONS),
        workMode: pick(MODES),
        source: pick(SOURCES),
        url: '',
        salaryMin: salaryBase * 1000,
        salaryMax: (salaryBase + 10) * 1000,
        stage: reached,
        appliedDate,
        notes: '',
        tags: random() > 0.55 ? [pick(TAG_POOL)] : [],
        contact: '',
        history,
        starred: random() > 0.92,
        createdAt: date.toISOString(),
        updatedAt: date.toISOString(),
      })
    }
  }

  return { applications, events: buildDemoEvents(random, today) }
}

function buildDemoEvents(random: () => number, today: Date): CalendarEvent[] {
  const events: CalendarEvent[] = []
  const now = new Date().toISOString()

  const push = (
    title: string,
    categoryId: string,
    dayOffset: number,
    hour: number,
    durationMin: number,
    extra: Partial<CalendarEvent> = {},
  ) => {
    const start = new Date(addDays(today, dayOffset).setHours(hour, 0, 0, 0))
    const end = new Date(start.getTime() + durationMin * 60_000)
    events.push({
      id: uid('evt'),
      title,
      notes: '',
      location: '',
      categoryId,
      allDay: false,
      start: toLocalDateTime(start),
      end: toLocalDateTime(end),
      recurrence: null,
      exceptions: [],
      createdAt: now,
      updatedAt: now,
      ...extra,
    })
  }

  // A standing weekly slot, so the recurrence engine has something to expand.
  push('Job hunt power hour', 'cat_jobhunt', -28, 9, 60, {
    recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3], until: null },
  })
  push('Gym', 'cat_health', -30, 18, 60, {
    recurrence: { freq: 'weekly', interval: 1, byWeekday: [2, 4, 6], until: null },
  })
  push('Portfolio project', 'cat_learning', -21, 20, 90, {
    recurrence: { freq: 'weekly', interval: 1, byWeekday: [0], until: null },
  })

  const oneOffs: [string, string, number, number, number][] = [
    ['Coffee with Priya', 'cat_personal', -6, 11, 60],
    ['Screening call — Baseline', 'cat_jobhunt', -4, 14, 30],
    ['Dentist', 'cat_health', -2, 9, 45],
    ['Tech interview — Fathom', 'cat_jobhunt', 2, 10, 90],
    ['Update CV', 'cat_jobhunt', 3, 19, 60],
    ['Team retro', 'cat_work', 4, 15, 45],
    ['System design practice', 'cat_learning', 5, 20, 60],
    ['Final round — Orbital Systems', 'cat_jobhunt', 8, 13, 120],
    ['Weekend away', 'cat_personal', 12, 9, 60],
  ]
  for (const [title, category, offset, hour, duration] of oneOffs) {
    push(title, category, offset, hour, duration)
  }

  // One all-day, multi-day entry to exercise the multi-day rendering path.
  const tripStart = new Date(addDays(today, 12).setHours(0, 0, 0, 0))
  const tripEnd = new Date(addDays(today, 14).setHours(23, 59, 0, 0))
  events.push({
    id: uid('evt'),
    title: 'Trip to Edinburgh',
    notes: 'Out of office',
    location: 'Edinburgh',
    categoryId: 'cat_personal',
    allDay: true,
    start: toLocalDateTime(tripStart),
    end: toLocalDateTime(tripEnd),
    recurrence: null,
    exceptions: [],
    createdAt: now,
    updatedAt: now,
  })

  void random
  return events
}
