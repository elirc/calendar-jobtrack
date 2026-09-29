/** Local-datetime string, no timezone: `YYYY-MM-DDTHH:mm`. */
export type LocalDateTime = string
/** Local-date string: `YYYY-MM-DD`. */
export type DateKey = string

/* ---------------------------------- calendar --------------------------------- */

export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface Recurrence {
  freq: RecurrenceFreq
  /** Every N periods. 1 = every day/week/month/year. */
  interval: number
  /** 0=Sun..6=Sat. Only meaningful for `weekly`; empty means "same weekday as the start". */
  byWeekday: number[]
  /** Inclusive last date the series may produce. `null` = open-ended. */
  until: DateKey | null
}

export interface CalendarEvent {
  id: string
  title: string
  notes: string
  location: string
  /** Id of a Category. Falls back to the first category when unknown. */
  categoryId: string
  allDay: boolean
  start: LocalDateTime
  end: LocalDateTime
  recurrence: Recurrence | null
  /** Occurrence dates removed from a recurring series. */
  exceptions: DateKey[]
  /** Set when this event was split out of a recurring series. */
  detachedFrom?: { seriesId: string; date: DateKey }
  /** Set when the event was created from a job application milestone. */
  jobId?: string
  createdAt: string
  updatedAt: string
}

/** A concrete, placed occurrence of an event — what views actually render. */
export interface EventOccurrence {
  /** `${event.id}::${date}` — unique per occurrence. */
  key: string
  event: CalendarEvent
  /** Date this occurrence starts on. */
  date: DateKey
  start: Date
  end: Date
}

export interface Category {
  id: string
  name: string
  /** A `--series-N` slot, 1-8. Keeps every category on the validated palette. */
  slot: number
  /** Hidden categories stay in the data but are filtered out of views. */
  hidden: boolean
}

/* ------------------------------------ jobs ----------------------------------- */

export const JOB_STAGES = [
  'wishlist',
  'applied',
  'screening',
  'interview',
  'offer',
  'rejected',
  'ghosted',
] as const

export type JobStage = (typeof JOB_STAGES)[number]

/** Stages that mean "this application is no longer live". */
export const CLOSED_STAGES: JobStage[] = ['rejected', 'ghosted']

/** The forward funnel, in order. Used for the funnel chart and progress checks. */
export const FUNNEL_STAGES: JobStage[] = ['applied', 'screening', 'interview', 'offer']

export type WorkMode = 'remote' | 'hybrid' | 'onsite' | 'unknown'

export interface StageChange {
  id: string
  stage: JobStage
  date: DateKey
  note: string
}

export interface JobApplication {
  id: string
  company: string
  role: string
  location: string
  workMode: WorkMode
  /** Free text — "LinkedIn", "referral: Dana", "company site". */
  source: string
  url: string
  salaryMin: number | null
  salaryMax: number | null
  stage: JobStage
  /** The day the application went out. Drives every "per day" statistic. */
  appliedDate: DateKey
  notes: string
  tags: string[]
  contact: string
  /** Full stage history, oldest first. Always contains at least the creation entry. */
  history: StageChange[]
  /** Marked applications float to the top of the board. */
  starred: boolean
  createdAt: string
  updatedAt: string
}

/* ---------------------------------- settings --------------------------------- */

export type ThemeChoice = 'light' | 'dark' | 'system'
export type CalendarView = 'month' | 'week' | 'day' | 'agenda'

export interface Settings {
  theme: ThemeChoice
  /** 0 = Sunday, 1 = Monday. */
  weekStartsOn: 0 | 1
  use24Hour: boolean
  defaultView: CalendarView
  /** First hour shown in week/day grids. */
  dayStartHour: number
  dayEndHour: number
  /** Applications per day that counts as "goal met" — the streak unit. */
  dailyGoal: number
  /** Days without a reply before an application is nudged as stale. */
  stalePeriodDays: number
  /** Auto-create a calendar event when an application moves to interview. */
  autoScheduleInterviews: boolean
  showWeekNumbers: boolean
  displayName: string
}

/* ------------------------------------ game ----------------------------------- */

export interface Achievement {
  id: string
  name: string
  description: string
  /** Lucide icon name resolved by the UI. */
  icon: string
  /** Tier drives the badge treatment. */
  tier: 'bronze' | 'silver' | 'gold'
  /** Returns progress toward the badge as `[current, target]`. */
  progress: (ctx: GameContext) => [number, number]
}

export interface GameContext {
  applications: JobApplication[]
  events: CalendarEvent[]
  /** Per-day application counts, keyed by DateKey. */
  perDay: Map<DateKey, number>
  currentStreak: number
  longestStreak: number
  dailyGoal: number
  today: DateKey
}

export interface EarnedAchievement extends Achievement {
  earned: boolean
  current: number
  target: number
}
