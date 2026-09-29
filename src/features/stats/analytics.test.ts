import { describe, expect, it } from 'vitest'
import {
  applicationSeries,
  buildFunnel,
  computeStreaks,
  countBy,
  headlineStats,
  isActive,
  isApplied,
  median,
  perDayCounts,
  reachedStage,
  sourceInsights,
  staleApplications,
  timeToFirstResponse,
} from './analytics'
import { fromDateKey } from '@/lib/date'
import { historyOf, makeApplication } from '@/test/factories'

describe('isApplied / isActive', () => {
  it('treats a wishlist entry as not yet applied', () => {
    const app = makeApplication({ stage: 'wishlist', history: historyOf([['wishlist', '2026-07-01']]) })
    expect(isApplied(app)).toBe(false)
    expect(isActive(app)).toBe(false)
  })

  it('counts a rejected application as applied but no longer active', () => {
    const app = makeApplication({
      stage: 'rejected',
      history: historyOf([
        ['applied', '2026-07-01'],
        ['rejected', '2026-07-08'],
      ]),
    })
    expect(isApplied(app)).toBe(true)
    expect(isActive(app)).toBe(false)
  })
})

describe('reachedStage', () => {
  it('remembers a stage the application has since moved past', () => {
    const app = makeApplication({
      stage: 'rejected',
      history: historyOf([
        ['applied', '2026-07-01'],
        ['interview', '2026-07-10'],
        ['rejected', '2026-07-15'],
      ]),
    })

    expect(reachedStage(app, 'interview')).toBe(true)
    expect(reachedStage(app, 'screening')).toBe(true)
    expect(reachedStage(app, 'offer')).toBe(false)
    expect(reachedStage(app, 'rejected')).toBe(true)
  })
})

describe('computeStreaks', () => {
  const perDay = (entries: [string, number][]) => new Map(entries)

  it('counts consecutive days that meet the goal', () => {
    const result = computeStreaks(
      perDay([
        ['2026-07-31', 3],
        ['2026-07-30', 2],
        ['2026-07-29', 1],
      ]),
      2,
      '2026-07-31',
    )

    expect(result.todayMet).toBe(true)
    expect(result.todayCount).toBe(3)
    expect(result.current).toBe(2)
  })

  it('keeps an unfinished today from breaking a live streak', () => {
    const result = computeStreaks(
      perDay([
        ['2026-07-30', 2],
        ['2026-07-29', 2],
      ]),
      2,
      '2026-07-31',
    )

    expect(result.todayMet).toBe(false)
    expect(result.current).toBe(2)
  })

  it('breaks the streak when a day in the middle misses the goal', () => {
    const result = computeStreaks(
      perDay([
        ['2026-07-31', 2],
        ['2026-07-30', 0],
        ['2026-07-29', 2],
        ['2026-07-28', 2],
        ['2026-07-27', 2],
      ]),
      2,
      '2026-07-31',
    )

    expect(result.current).toBe(1)
    expect(result.longest).toBe(3)
  })

  it('reports zero on an empty history', () => {
    const result = computeStreaks(new Map(), 3, '2026-07-31')
    expect(result).toEqual({ current: 0, longest: 0, todayMet: false, todayCount: 0 })
  })
})

describe('perDayCounts', () => {
  it('groups applications by the day they were sent, ignoring wishlist items', () => {
    const counts = perDayCounts([
      makeApplication({ appliedDate: '2026-07-01' }),
      makeApplication({ appliedDate: '2026-07-01' }),
      makeApplication({ appliedDate: '2026-07-02' }),
      makeApplication({
        appliedDate: '2026-07-02',
        stage: 'wishlist',
        history: historyOf([['wishlist', '2026-07-02']]),
      }),
    ])

    expect(counts.get('2026-07-01')).toBe(2)
    expect(counts.get('2026-07-02')).toBe(1)
  })
})

describe('buildFunnel', () => {
  it('counts everyone who ever reached each stage and the conversion between them', () => {
    const apps = [
      makeApplication({ stage: 'applied' }),
      makeApplication({ stage: 'applied' }),
      makeApplication({
        stage: 'screening',
        history: historyOf([
          ['applied', '2026-07-01'],
          ['screening', '2026-07-05'],
        ]),
      }),
      makeApplication({
        stage: 'offer',
        history: historyOf([
          ['applied', '2026-07-01'],
          ['screening', '2026-07-05'],
          ['interview', '2026-07-09'],
          ['offer', '2026-07-15'],
        ]),
      }),
    ]

    const funnel = buildFunnel(apps)

    expect(funnel.map((s) => s.count)).toEqual([4, 2, 1, 1])
    expect(funnel[1].conversion).toBeCloseTo(0.5)
    expect(funnel[2].conversion).toBeCloseTo(0.5)
  })
})

describe('timeToFirstResponse', () => {
  it('measures days from applying to the first reply of any kind', () => {
    const app = makeApplication({
      appliedDate: '2026-07-01',
      stage: 'rejected',
      history: historyOf([
        ['applied', '2026-07-01'],
        ['rejected', '2026-07-09'],
      ]),
    })

    expect(timeToFirstResponse(app)).toBe(8)
  })

  it('returns null while an application is still waiting', () => {
    expect(timeToFirstResponse(makeApplication())).toBeNull()
  })
})

describe('median', () => {
  it('averages the middle pair for an even-length list', () => {
    expect(median([1, 2, 3, 4])).toBe(2.5)
  })

  it('returns null for an empty list', () => {
    expect(median([])).toBeNull()
  })
})

describe('headlineStats', () => {
  it('summarises reply rate, ghost rate and recent volume', () => {
    const apps = [
      makeApplication({ appliedDate: '2026-07-30' }),
      makeApplication({ appliedDate: '2026-07-28' }),
      makeApplication({
        appliedDate: '2026-07-20',
        stage: 'ghosted',
        history: historyOf([
          ['applied', '2026-07-20'],
          ['ghosted', '2026-07-30'],
        ]),
      }),
      makeApplication({
        appliedDate: '2026-07-10',
        stage: 'interview',
        history: historyOf([
          ['applied', '2026-07-10'],
          ['screening', '2026-07-14'],
          ['interview', '2026-07-20'],
        ]),
      }),
    ]

    const stats = headlineStats(apps, '2026-07-31')

    expect(stats.totalApplied).toBe(4)
    expect(stats.interviews).toBe(1)
    expect(stats.offers).toBe(0)
    expect(stats.responseRate).toBeCloseTo(0.25)
    expect(stats.ghostRate).toBeCloseTo(0.25)
    expect(stats.appliedLast7).toBe(2)
  })
})

describe('applicationSeries', () => {
  it('keeps empty buckets so gaps in effort stay visible', () => {
    const series = applicationSeries(
      [makeApplication({ appliedDate: '2026-07-01' })],
      'day',
      fromDateKey('2026-07-01'),
      fromDateKey('2026-07-05'),
      0,
    )

    expect(series).toHaveLength(5)
    expect(series[0].count).toBe(1)
    expect(series[1].count).toBe(0)
  })

  it('rolls applications up into month buckets', () => {
    const series = applicationSeries(
      [
        makeApplication({ appliedDate: '2026-05-04' }),
        makeApplication({ appliedDate: '2026-05-20' }),
        makeApplication({ appliedDate: '2026-07-02' }),
      ],
      'month',
      fromDateKey('2026-05-01'),
      fromDateKey('2026-07-31'),
      0,
    )

    expect(series).toHaveLength(3)
    expect(series[0].count).toBe(2)
    expect(series[2].count).toBe(1)
  })
})

describe('countBy', () => {
  it('labels blank values and sorts by volume', () => {
    const rows = countBy(
      [
        makeApplication({ source: 'LinkedIn' }),
        makeApplication({ source: 'LinkedIn' }),
        makeApplication({ source: '' }),
      ],
      (a) => a.source,
    )

    expect(rows[0]).toEqual({ label: 'LinkedIn', count: 2 })
    expect(rows[1]).toEqual({ label: 'Unspecified', count: 1 })
  })
})

describe('staleApplications', () => {
  it('flags live applications with no recent activity', () => {
    const quiet = makeApplication({ appliedDate: '2026-07-01', company: 'Quiet' })
    const fresh = makeApplication({ appliedDate: '2026-07-29', company: 'Fresh' })
    const closed = makeApplication({
      appliedDate: '2026-06-01',
      stage: 'rejected',
      history: historyOf([
        ['applied', '2026-06-01'],
        ['rejected', '2026-06-04'],
      ]),
    })

    const stale = staleApplications([quiet, fresh, closed], 14, '2026-07-31')

    expect(stale.map((a) => a.company)).toEqual(['Quiet'])
  })
})

describe('sourceInsights', () => {
  it('ignores sources without enough volume to mean anything', () => {
    const apps = [
      ...Array.from({ length: 3 }, () => makeApplication({ source: 'Referral' })),
      makeApplication({ source: 'Indeed' }),
    ]

    const insights = sourceInsights(apps, 3)

    expect(insights).toHaveLength(1)
    expect(insights[0].source).toBe('Referral')
  })
})
