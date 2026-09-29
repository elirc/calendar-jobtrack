import { useMemo, useState } from 'react'
import { addDays, format, startOfMonth, subDays, subMonths } from 'date-fns'
import { AlarmClock, BarChart3, Table2 } from 'lucide-react'
import { Segmented } from '@/components/ui/Segmented'
import { EmptyState } from '@/components/ui/EmptyState'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { ColumnChart } from '@/components/charts/ColumnChart'
import { Funnel } from '@/components/charts/Funnel'
import { HBarChart } from '@/components/charts/HBarChart'
import { Heatmap } from '@/components/charts/Heatmap'
import { StatTile } from '@/components/charts/StatTile'
import { compactNumber, percent } from '@/components/charts/scale'
import { fromDateKey, relativeDayLabel, todayKey } from '@/lib/date'
import { useJobs } from '@/store/jobs'
import { useSettings } from '@/store/settings'
import { STAGE_META, WORK_MODE_LABELS } from '@/features/jobs/stageMeta'
import {
  applicationSeries,
  buildFunnel,
  countBy,
  headlineStats,
  isApplied,
  perDayCounts,
  sourceInsights,
  stageDistribution,
  staleApplications,
  type Granularity,
} from './analytics'

type RangeKey = '30d' | '90d' | '12m' | 'all'

const RANGE_OPTIONS: { value: RangeKey; label: string }[] = [
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
  { value: 'all', label: 'All time' },
]

export function StatsPage() {
  const applications = useJobs((s) => s.applications)
  const { weekStartsOn, dailyGoal, stalePeriodDays } = useSettings()

  const [range, setRange] = useState<RangeKey>('90d')
  const [showTable, setShowTable] = useState(false)

  const applied = useMemo(() => applications.filter(isApplied), [applications])
  const today = todayKey()

  const { from, to, granularity, rangeLabel } = useMemo(() => {
    const now = new Date()
    if (range === '30d') {
      return {
        from: subDays(now, 29),
        to: now,
        granularity: 'day' as Granularity,
        rangeLabel: 'Last 30 days, by day',
      }
    }
    if (range === '90d') {
      return {
        from: subDays(now, 89),
        to: now,
        granularity: 'week' as Granularity,
        rangeLabel: 'Last 90 days, by week',
      }
    }
    if (range === '12m') {
      return {
        from: startOfMonth(subMonths(now, 11)),
        to: now,
        granularity: 'month' as Granularity,
        rangeLabel: 'Last 12 months, by month',
      }
    }
    const earliest = applied.reduce<string | null>(
      (min, a) => (min === null || a.appliedDate < min ? a.appliedDate : min),
      null,
    )
    return {
      from: earliest ? fromDateKey(earliest) : subDays(now, 29),
      to: now,
      granularity: 'month' as Granularity,
      rangeLabel: 'Everything logged, by month',
    }
  }, [range, applied])

  const inRange = useMemo(
    () =>
      applied.filter((a) => {
        const date = fromDateKey(a.appliedDate)
        return date >= from && date <= to
      }),
    [applied, from, to],
  )

  const series = useMemo(
    () => applicationSeries(applied, granularity, from, to, weekStartsOn),
    [applied, granularity, from, to, weekStartsOn],
  )

  const headline = useMemo(() => headlineStats(applications, today), [applications, today])
  const funnel = useMemo(() => buildFunnel(applied), [applied])
  const perDay = useMemo(() => perDayCounts(applications), [applications])
  const stale = useMemo(
    () => staleApplications(applications, stalePeriodDays, today),
    [applications, stalePeriodDays, today],
  )
  const insights = useMemo(() => sourceInsights(applied), [applied])

  const bySource = useMemo(() => countBy(inRange, (a) => a.source), [inRange])
  const byMode = useMemo(
    () => countBy(inRange, (a) => WORK_MODE_LABELS[a.workMode] ?? 'Unspecified'),
    [inRange],
  )
  const byStage = useMemo(
    () =>
      stageDistribution(applications).map((s) => ({
        label: STAGE_META[s.stage].label,
        count: s.count,
        color: STAGE_META[s.stage].color,
      })),
    [applications],
  )

  if (applied.length === 0) {
    return (
      <div className="p-6">
        <h1 className="mb-4 text-[17px] font-semibold tracking-tight">Stats</h1>
        <EmptyState
          icon={BarChart3}
          title="No data to chart yet"
          body="Once applications are logged, this page fills in with trends, a funnel, response rates and a year-long activity map."
        />
      </div>
    )
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-[17px] font-semibold tracking-tight">Stats</h1>
        <div className="ml-auto">
          <Segmented value={range} options={RANGE_OPTIONS} onChange={setRange} size="sm" />
        </div>
      </header>

      {/* Hero figure — exactly one per view. */}
      <section className="card flex flex-wrap items-end gap-x-8 gap-y-4 p-5">
        <div>
          <p className="text-[11px] font-medium text-ink-muted">Applications sent</p>
          <p className="mt-1 text-5xl font-semibold leading-none text-ink">
            {compactNumber(headline.totalApplied)}
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            {headline.appliedLast7} in the last 7 days
            {headline.appliedPrev7 > 0 ? (
              <>
                {' · '}
                <span
                  className="font-medium"
                  style={{
                    color:
                      headline.appliedLast7 >= headline.appliedPrev7
                        ? 'var(--delta-up)'
                        : 'var(--critical)',
                  }}
                >
                  {headline.appliedLast7 - headline.appliedPrev7 >= 0 ? '+' : ''}
                  {headline.appliedLast7 - headline.appliedPrev7}
                </span>{' '}
                vs the 7 before
              </>
            ) : null}
          </p>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat label="In play" value={headline.active} />
          <MiniStat label="Interviews" value={headline.interviews} />
          <MiniStat label="Offers" value={headline.offers} />
          <MiniStat label="Reply rate" value={percent(headline.responseRate)} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartFrame
          title="Applications over time"
          subtitle={rangeLabel}
          className="lg:col-span-2"
          action={
            <button
              type="button"
              onClick={() => setShowTable((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] text-ink-2 transition hover:bg-surface-2"
            >
              <Table2 size={12} />
              {showTable ? 'Chart' : 'Table'}
            </button>
          }
        >
          {showTable ? (
            <div className="max-h-56 overflow-y-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="text-left text-ink-muted">
                    <th className="py-1 font-medium">Period</th>
                    <th className="py-1 text-right font-medium">Applications</th>
                  </tr>
                </thead>
                <tbody>
                  {series.map((point) => (
                    <tr key={point.key} className="border-t border-line">
                      <td className="py-1 text-ink-2">{point.label}</td>
                      <td className="py-1 text-right text-ink tabular">{point.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ColumnChart
              data={series}
              target={
                granularity === 'day' ? { value: dailyGoal, label: 'Daily goal' } : undefined
              }
            />
          )}
        </ChartFrame>

        <ChartFrame title="Pipeline funnel" subtitle="How far applications get, all time">
          <Funnel steps={funnel} />
          <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[11px]">
            <Row
              label="Applied → interview"
              value={percent(
                headline.totalApplied ? headline.interviews / headline.totalApplied : 0,
              )}
            />
            <Row
              label="Median first reply"
              value={
                headline.medianResponseDays === null
                  ? 'no replies yet'
                  : `${headline.medianResponseDays} days`
              }
            />
            <Row label="Went quiet" value={percent(headline.ghostRate)} />
          </dl>
        </ChartFrame>
      </div>

      <ChartFrame title="Activity map" subtitle="Every day of the last 12 months">
        <Heatmap
          perDay={perDay}
          from={addDays(subMonths(new Date(), 12), 1)}
          to={new Date()}
          weekStartsOn={weekStartsOn}
          dailyGoal={dailyGoal}
        />
      </ChartFrame>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartFrame title="Where they came from" subtitle={`Sources · ${rangeLabel.toLowerCase()}`}>
          <HBarChart data={bySource} />
        </ChartFrame>

        <ChartFrame title="Current stage" subtitle="Every application, right now">
          <HBarChart data={byStage} maxRows={7} />
        </ChartFrame>

        <ChartFrame title="Work mode" subtitle={`Applications in range`}>
          <HBarChart data={byMode} color="var(--series-3)" maxRows={4} />
        </ChartFrame>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartFrame
          title="Which sources actually convert"
          subtitle="Interview rate, sources with 3+ applications"
        >
          {insights.length === 0 ? (
            <p className="py-6 text-center text-[11px] text-ink-muted">
              Not enough volume per source yet — keep logging where each application came from.
            </p>
          ) : (
            <table className="w-full text-[12px]">
              <thead>
                <tr className="text-left text-ink-muted">
                  <th className="py-1 font-medium">Source</th>
                  <th className="py-1 text-right font-medium">Sent</th>
                  <th className="py-1 text-right font-medium">Interviews</th>
                  <th className="py-1 text-right font-medium">Rate</th>
                </tr>
              </thead>
              <tbody>
                {insights.map((row) => (
                  <tr key={row.source} className="border-t border-line">
                    <td className="max-w-40 truncate py-1.5 text-ink">{row.source}</td>
                    <td className="py-1.5 text-right text-ink-2 tabular">{row.applied}</td>
                    <td className="py-1.5 text-right text-ink-2 tabular">{row.interviews}</td>
                    <td className="py-1.5 text-right font-medium text-ink tabular">
                      {percent(row.rate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </ChartFrame>

        <ChartFrame
          title="Gone quiet"
          subtitle={`Live applications with no activity for ${stalePeriodDays}+ days`}
        >
          {stale.length === 0 ? (
            <p className="py-6 text-center text-[11px] text-ink-muted">
              Nothing is stale — every live application has had recent activity.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {stale.slice(0, 8).map((app) => (
                <li key={app.id} className="flex items-center gap-2 text-[12px]">
                  <AlarmClock size={12} className="shrink-0" style={{ color: 'var(--serious)' }} />
                  <span className="min-w-0 flex-1 truncate text-ink">
                    {app.company || 'Untitled'}
                    {app.role ? <span className="text-ink-muted"> · {app.role}</span> : null}
                  </span>
                  <span className="shrink-0 text-ink-muted">
                    {relativeDayLabel(fromDateKey(app.appliedDate))}
                  </span>
                </li>
              ))}
              {stale.length > 8 ? (
                <li className="pt-1 text-[11px] text-ink-muted">
                  and {stale.length - 8} more — showing the 8 oldest.
                </li>
              ) : null}
            </ul>
          )}
        </ChartFrame>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Applied in range"
          value={compactNumber(inRange.length)}
          hint={`${format(from, 'd MMM yyyy')} – ${format(to, 'd MMM yyyy')}`}
          trend={series.slice(-12).map((p) => p.count)}
        />
        <StatTile
          label="Reply rate"
          value={percent(headline.responseRate)}
          hint="Any response, including rejections"
        />
        <StatTile
          label="Median days to reply"
          value={headline.medianResponseDays === null ? '—' : headline.medianResponseDays}
          hint="From applied to first response"
        />
        <StatTile
          label="Applications per interview"
          value={
            headline.interviews > 0
              ? (headline.totalApplied / headline.interviews).toFixed(1)
              : '—'
          }
          hint="Lower is better"
        />
      </div>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border border-line bg-surface-2 px-3 py-2">
      <p className="text-[11px] text-ink-muted">{label}</p>
      <p className="mt-0.5 text-lg font-semibold leading-none text-ink">{value}</p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-medium text-ink tabular">{value}</dd>
    </div>
  )
}
