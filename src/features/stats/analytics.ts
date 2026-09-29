import { addDays, format, startOfMonth, startOfWeek } from 'date-fns'
import type { DateKey, JobApplication, JobStage } from '@/types'
import { CLOSED_STAGES, FUNNEL_STAGES } from '@/types'
import { daysBetweenKeys, fromDateKey, toDateKey } from '@/lib/date'

/** How far along the forward funnel a stage sits. Terminal stages score -1. */
const STAGE_RANK: Record<JobStage, number> = {
  wishlist: 0,
  applied: 1,
  screening: 2,
  interview: 3,
  offer: 4,
  rejected: -1,
  ghosted: -1,
}

/** Stages that prove the other side replied. */
const RESPONSE_STAGES: JobStage[] = ['screening', 'interview', 'offer', 'rejected']

/** A wishlist entry is a bookmark, not an application. */
export function isApplied(app: JobApplication): boolean {
  return app.stage !== 'wishlist' || app.history.some((h) => STAGE_RANK[h.stage] >= 1)
}

export function isActive(app: JobApplication): boolean {
  return isApplied(app) && !CLOSED_STAGES.includes(app.stage)
}

/** Did this application ever get to `target`, even if it has since moved on? */
export function reachedStage(app: JobApplication, target: JobStage): boolean {
  const need = STAGE_RANK[target]
  if (need < 0) return app.stage === target || app.history.some((h) => h.stage === target)
  if (STAGE_RANK[app.stage] >= need) return true
  return app.history.some((h) => STAGE_RANK[h.stage] >= need)
}

/** Applications sent per day, keyed by applied date. */
export function perDayCounts(applications: JobApplication[]): Map<DateKey, number> {
  const counts = new Map<DateKey, number>()
  for (const app of applications) {
    if (!isApplied(app)) continue
    counts.set(app.appliedDate, (counts.get(app.appliedDate) ?? 0) + 1)
  }
  return counts
}

export interface Streaks {
  current: number
  longest: number
  /** True when today's goal is already met. */
  todayMet: boolean
  todayCount: number
}

/**
 * A day counts toward the streak when it meets the daily goal.
 * Today is forgiving: an unfinished today does not break a run that is
 * otherwise alive through yesterday.
 */
export function computeStreaks(
  perDay: Map<DateKey, number>,
  dailyGoal: number,
  today: DateKey,
): Streaks {
  const goal = Math.max(1, dailyGoal)
  const todayCount = perDay.get(today) ?? 0
  const todayMet = todayCount >= goal

  let current = 0
  let cursor = fromDateKey(today)
  if (!todayMet) cursor = addDays(cursor, -1) // yesterday-anchored run stays alive

  for (let i = 0; i < 3650; i++) {
    const key = toDateKey(cursor)
    if ((perDay.get(key) ?? 0) >= goal) {
      current++
      cursor = addDays(cursor, -1)
    } else break
  }

  const metDays = [...perDay.entries()]
    .filter(([, n]) => n >= goal)
    .map(([d]) => d)
    .sort()

  let longest = 0
  let run = 0
  let prev: DateKey | null = null
  for (const day of metDays) {
    run = prev && daysBetweenKeys(prev, day) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = day
  }

  return { current, longest: Math.max(longest, current), todayMet, todayCount }
}

export interface FunnelStep {
  stage: JobStage
  label: string
  count: number
  /** Share of the previous step that made it here, 0-1. */
  conversion: number
}

const STAGE_LABELS: Record<JobStage, string> = {
  wishlist: 'Wishlist',
  applied: 'Applied',
  screening: 'Screening',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  ghosted: 'Ghosted',
}

export function stageLabel(stage: JobStage): string {
  return STAGE_LABELS[stage]
}

export function buildFunnel(applications: JobApplication[]): FunnelStep[] {
  const steps = FUNNEL_STAGES.map((stage) => ({
    stage,
    label: STAGE_LABELS[stage],
    count: applications.filter((a) => reachedStage(a, stage)).length,
    conversion: 0,
  }))
  for (let i = 0; i < steps.length; i++) {
    const prev = i === 0 ? steps[0].count : steps[i - 1].count
    steps[i].conversion = prev > 0 ? steps[i].count / prev : 0
  }
  return steps
}

/** Days from applying to the first sign of life. `null` when still waiting. */
export function timeToFirstResponse(app: JobApplication): number | null {
  const replies = app.history
    .filter((h) => RESPONSE_STAGES.includes(h.stage))
    .map((h) => h.date)
    .sort()
  if (!replies.length) return null
  return Math.max(0, daysBetweenKeys(app.appliedDate, replies[0]))
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export interface Headline {
  totalApplied: number
  active: number
  interviews: number
  offers: number
  responseRate: number
  ghostRate: number
  medianResponseDays: number | null
  appliedLast7: number
  appliedPrev7: number
}

export function headlineStats(applications: JobApplication[], today: DateKey): Headline {
  const applied = applications.filter(isApplied)
  const responded = applied.filter((a) => RESPONSE_STAGES.some((s) => reachedStage(a, s)))
  const ghosted = applied.filter((a) => a.stage === 'ghosted')

  const responseDays = applied
    .map(timeToFirstResponse)
    .filter((d): d is number => d !== null)

  const inWindow = (a: JobApplication, from: number, to: number) => {
    const age = daysBetweenKeys(a.appliedDate, today)
    return age >= from && age < to
  }

  return {
    totalApplied: applied.length,
    active: applied.filter(isActive).length,
    interviews: applied.filter((a) => reachedStage(a, 'interview')).length,
    offers: applied.filter((a) => reachedStage(a, 'offer')).length,
    responseRate: applied.length ? responded.length / applied.length : 0,
    ghostRate: applied.length ? ghosted.length / applied.length : 0,
    medianResponseDays: median(responseDays),
    appliedLast7: applied.filter((a) => inWindow(a, 0, 7)).length,
    appliedPrev7: applied.filter((a) => inWindow(a, 7, 14)).length,
  }
}

export type Granularity = 'day' | 'week' | 'month'

export interface SeriesPoint {
  key: string
  label: string
  count: number
}

/**
 * Application counts bucketed over a continuous span, including empty buckets —
 * gaps in effort are part of the story and must not be collapsed.
 */
export function applicationSeries(
  applications: JobApplication[],
  granularity: Granularity,
  from: Date,
  to: Date,
  weekStartsOn: 0 | 1,
): SeriesPoint[] {
  const bucketOf = (date: Date): { key: string; label: string } => {
    if (granularity === 'day') return { key: toDateKey(date), label: format(date, 'MMM d') }
    if (granularity === 'week') {
      const s = startOfWeek(date, { weekStartsOn })
      return { key: toDateKey(s), label: format(s, 'MMM d') }
    }
    const s = startOfMonth(date)
    return { key: toDateKey(s), label: format(s, 'MMM yyyy') }
  }

  const buckets = new Map<string, SeriesPoint>()
  const step = granularity === 'day' ? 1 : granularity === 'week' ? 7 : 28
  for (let cursor = new Date(from); cursor <= to; cursor = addDays(cursor, step)) {
    const { key, label } = bucketOf(cursor)
    if (!buckets.has(key)) buckets.set(key, { key, label, count: 0 })
  }
  // A 28-day stride can skip a month boundary; make sure the last bucket exists.
  const last = bucketOf(to)
  if (!buckets.has(last.key)) buckets.set(last.key, { ...last, count: 0 })

  for (const app of applications) {
    if (!isApplied(app)) continue
    const date = fromDateKey(app.appliedDate)
    if (date < from || date > to) continue
    const { key, label } = bucketOf(date)
    const bucket = buckets.get(key) ?? { key, label, count: 0 }
    bucket.count++
    buckets.set(key, bucket)
  }

  return [...buckets.values()].sort((a, b) => a.key.localeCompare(b.key))
}

export interface Breakdown {
  label: string
  count: number
}

export function countBy(
  applications: JobApplication[],
  pick: (app: JobApplication) => string,
  emptyLabel = 'Unspecified',
): Breakdown[] {
  const counts = new Map<string, number>()
  for (const app of applications) {
    const raw = pick(app).trim()
    const label = raw || emptyLabel
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

export function stageDistribution(applications: JobApplication[]): { stage: JobStage; count: number }[] {
  return (Object.keys(STAGE_RANK) as JobStage[])
    .map((stage) => ({ stage, count: applications.filter((a) => a.stage === stage).length }))
    .filter((s) => s.count > 0)
}

/** Live applications that have gone quiet for longer than the user's patience. */
export function staleApplications(
  applications: JobApplication[],
  stalePeriodDays: number,
  today: DateKey,
): JobApplication[] {
  return applications
    .filter(isActive)
    .filter((a) => {
      const lastTouch = a.history.reduce((max, h) => (h.date > max ? h.date : max), a.appliedDate)
      return daysBetweenKeys(lastTouch, today) >= stalePeriodDays
    })
    .sort((a, b) => a.appliedDate.localeCompare(b.appliedDate))
}

/** Best/worst source by interview rate, for sources with enough volume to mean anything. */
export interface SourceInsight {
  source: string
  applied: number
  interviews: number
  rate: number
}

export function sourceInsights(applications: JobApplication[], minVolume = 3): SourceInsight[] {
  const bySource = new Map<string, JobApplication[]>()
  for (const app of applications.filter(isApplied)) {
    const key = app.source.trim() || 'Unspecified'
    bySource.set(key, [...(bySource.get(key) ?? []), app])
  }
  return [...bySource.entries()]
    .map(([source, apps]) => {
      const interviews = apps.filter((a) => reachedStage(a, 'interview')).length
      return { source, applied: apps.length, interviews, rate: interviews / apps.length }
    })
    .filter((s) => s.applied >= minVolume)
    .sort((a, b) => b.rate - a.rate || b.applied - a.applied)
}
