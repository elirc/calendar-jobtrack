import { JOB_STAGES } from '../types'
// JSON has no runtime TypeScript types. Check every record before the caller
// replaces any of the calendar, job or settings stores.
export function validateBackupRecords(value: unknown): string | null {
  const object = (v: unknown): v is Record<string, any> =>
    !!v && typeof v === 'object' && !Array.isArray(v)
  const text = (v: unknown): v is string =>
    typeof v === 'string' && v.length <= 100000
  const nonempty = (v: unknown): v is string => text(v) && !!v.trim()
  const integer = (v: unknown, min = 0, max = 1000000) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
  const date = (v: unknown): v is string =>
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  const local = (v: unknown): v is string =>
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) &&
    date(v.slice(0, 10))
  const stamp = (v: unknown) => text(v) && Number.isFinite(Date.parse(v))
  const unique = (rows: any[]) =>
    rows.every((r) => object(r) && nonempty(r.id)) &&
    new Set(rows.map((r) => r.id)).size === rows.length
  if (!object(value)) return 'Invalid backup object.'
  const { settings: s, categories, events, applications } = value
  if (
    !object(s) ||
    !['light', 'dark', 'system'].includes(s.theme) ||
    ![0, 1].includes(s.weekStartsOn) ||
    !['month', 'week', 'day', 'agenda'].includes(s.defaultView) ||
    !integer(s.dayStartHour, 0, 23) ||
    !integer(s.dayEndHour, 1, 24) ||
    s.dayEndHour <= s.dayStartHour ||
    !integer(s.dailyGoal, 1) ||
    !integer(s.stalePeriodDays, 1) ||
    !text(s.displayName) ||
    ['use24Hour', 'autoScheduleInterviews', 'showWeekNumbers'].some(
      (k) => typeof s[k] !== 'boolean',
    )
  )
    return 'Invalid backup settings.'
  if (!stamp(value.exportedAt)) return 'Invalid export timestamp.'
  for (const [name, rows] of [
    ['categories', categories],
    ['events', events],
    ['applications', applications],
  ] as const)
    if (!Array.isArray(rows) || rows.length > 100000 || !unique(rows))
      return `Invalid or duplicate ${name} IDs.`
  for (const c of categories)
    if (
      !nonempty(c.name) ||
      !integer(c.slot, 1, 8) ||
      typeof c.hidden !== 'boolean'
    )
      return 'Invalid calendar category.'
  for (const e of events) {
    if (
      !nonempty(e.title) ||
      !text(e.notes) ||
      !text(e.location) ||
      !text(e.categoryId) ||
      typeof e.allDay !== 'boolean' ||
      !local(e.start) ||
      !local(e.end) ||
      e.end <= e.start ||
      !stamp(e.createdAt) ||
      !stamp(e.updatedAt) ||
      !Array.isArray(e.exceptions) ||
      !e.exceptions.every(date)
    )
      return 'Invalid calendar event.'
    if (e.recurrence !== null) {
      const r = e.recurrence
      if (
        !object(r) ||
        !['daily', 'weekly', 'monthly', 'yearly'].includes(r.freq) ||
        !integer(r.interval, 1, 1000) ||
        !Array.isArray(r.byWeekday) ||
        !r.byWeekday.every((d: unknown) => integer(d, 0, 6)) ||
        (r.until !== null && !date(r.until))
      )
        return 'Invalid event recurrence.'
    }
    if (
      e.detachedFrom !== undefined &&
      (!object(e.detachedFrom) ||
        !nonempty(e.detachedFrom.seriesId) ||
        !date(e.detachedFrom.date))
    )
      return 'Invalid detached event.'
    if (e.jobId !== undefined && !text(e.jobId))
      return 'Invalid linked application.'
  }
  for (const a of applications) {
    if (
      !nonempty(a.company) ||
      !nonempty(a.role) ||
      !JOB_STAGES.includes(a.stage) ||
      !date(a.appliedDate) ||
      !['remote', 'hybrid', 'onsite', 'unknown'].includes(a.workMode) ||
      !stamp(a.createdAt) ||
      !stamp(a.updatedAt) ||
      typeof a.starred !== 'boolean' ||
      ['location', 'source', 'url', 'notes', 'contact'].some(
        (k) => !text(a[k]),
      ) ||
      !Array.isArray(a.tags) ||
      !a.tags.every(text)
    )
      return 'Invalid application record.'
    for (const salary of [a.salaryMin, a.salaryMax])
      if (
        salary !== null &&
        (typeof salary !== 'number' || !Number.isFinite(salary) || salary < 0)
      )
        return 'Invalid salary.'
    if (
      a.salaryMin !== null &&
      a.salaryMax !== null &&
      a.salaryMin > a.salaryMax
    )
      return 'Salary minimum exceeds maximum.'
    if (
      !Array.isArray(a.history) ||
      !a.history.length ||
      !unique(a.history) ||
      a.history.some(
        (h: any) =>
          !JOB_STAGES.includes(h.stage) || !date(h.date) || !text(h.note),
      )
    )
      return 'Invalid application history.'
  }
  return null
}
