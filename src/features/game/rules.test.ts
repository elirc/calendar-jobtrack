import { describe, expect, it } from 'vitest'
import type { GameContext } from '@/types'
import {
  ACHIEVEMENTS,
  computeGameState,
  evaluateAchievements,
  levelState,
  totalXp,
  xpForLevel,
  XP_RULES,
} from './rules'
import { perDayCounts } from '@/features/stats/analytics'
import { historyOf, makeApplication, makeEvent } from '@/test/factories'

function contextOf(overrides: Partial<GameContext> = {}): GameContext {
  const applications = overrides.applications ?? []
  return {
    applications,
    events: [],
    perDay: overrides.perDay ?? perDayCounts(applications),
    currentStreak: 0,
    longestStreak: 0,
    dailyGoal: 3,
    today: '2026-07-31',
    ...overrides,
  }
}

describe('xpForLevel', () => {
  it('starts level 1 at zero and grows quadratically', () => {
    expect(xpForLevel(1)).toBe(0)
    expect(xpForLevel(2)).toBe(100)
    expect(xpForLevel(3)).toBe(300)
    expect(xpForLevel(4)).toBe(600)
  })
})

describe('levelState', () => {
  it('reports level 1 with no XP', () => {
    const state = levelState(0)
    expect(state.level).toBe(1)
    expect(state.intoLevel).toBe(0)
    expect(state.levelSpan).toBe(100)
    expect(state.progress).toBe(0)
  })

  it('advances exactly on a threshold', () => {
    const state = levelState(100)
    expect(state.level).toBe(2)
    expect(state.intoLevel).toBe(0)
    expect(state.levelSpan).toBe(200)
  })

  it('reports partial progress inside a level', () => {
    const state = levelState(200)
    expect(state.level).toBe(2)
    expect(state.intoLevel).toBe(100)
    expect(state.progress).toBeCloseTo(0.5)
  })

  it('gives every level a title', () => {
    for (const xp of [0, 100, 1000, 50_000]) {
      expect(levelState(xp).title.length).toBeGreaterThan(0)
    }
  })
})

describe('totalXp', () => {
  it('awards XP per application sent', () => {
    const context = contextOf({ applications: [makeApplication(), makeApplication()] })
    expect(totalXp(context)).toBe(2 * XP_RULES.application)
  })

  it('adds stage bonuses on top of the application award', () => {
    const app = makeApplication({
      stage: 'interview',
      history: historyOf([
        ['applied', '2026-07-01'],
        ['screening', '2026-07-05'],
        ['interview', '2026-07-10'],
      ]),
    })

    const context = contextOf({ applications: [app] })

    // application + screening + interview + two logged updates
    const expected =
      XP_RULES.application +
      XP_RULES.screening +
      XP_RULES.interview +
      2 * XP_RULES.activityNote

    expect(totalXp(context)).toBe(expected)
  })

  it('pays out for days that met the goal', () => {
    const applications = Array.from({ length: 3 }, () =>
      makeApplication({ appliedDate: '2026-07-30' }),
    )
    const context = contextOf({ applications, dailyGoal: 3 })

    expect(totalXp(context)).toBe(3 * XP_RULES.application + XP_RULES.goalDay)
  })

  it('counts calendar entries', () => {
    const context = contextOf({ events: [makeEvent(), makeEvent()] })
    expect(totalXp(context)).toBe(2 * XP_RULES.scheduledEvent)
  })
})

describe('evaluateAchievements', () => {
  it('locks everything on an empty profile', () => {
    const badges = evaluateAchievements(contextOf())
    expect(badges).toHaveLength(ACHIEVEMENTS.length)
    expect(badges.every((b) => !b.earned)).toBe(true)
  })

  it('unlocks the first badge on the first application', () => {
    const badges = evaluateAchievements(contextOf({ applications: [makeApplication()] }))
    const first = badges.find((b) => b.id === 'opening-move')

    expect(first?.earned).toBe(true)
    expect(first?.current).toBe(1)
  })

  it('caps reported progress at the target', () => {
    const applications = Array.from({ length: 25 }, () => makeApplication())
    const badges = evaluateAchievements(contextOf({ applications }))
    const tenApps = badges.find((b) => b.id === 'double-digits')

    expect(tenApps?.current).toBe(10)
    expect(tenApps?.target).toBe(10)
    expect(tenApps?.earned).toBe(true)
  })

  it('tracks streak badges from the longest run', () => {
    const badges = evaluateAchievements(contextOf({ longestStreak: 7 }))

    expect(badges.find((b) => b.id === 'warm-up')?.earned).toBe(true)
    expect(badges.find((b) => b.id === 'week-streak')?.earned).toBe(true)
    expect(badges.find((b) => b.id === 'month-streak')?.earned).toBe(false)
  })

  it('counts distinct sources for the wide-net badge', () => {
    const sources = ['LinkedIn', 'Indeed', 'Referral', 'Otta', 'Recruiter']
    const applications = sources.map((source) => makeApplication({ source }))

    const badges = evaluateAchievements(contextOf({ applications }))

    expect(badges.find((b) => b.id === 'wide-net')?.earned).toBe(true)
  })
})

describe('computeGameState', () => {
  it('reports XP, level and badge count together', () => {
    const applications = Array.from({ length: 10 }, () => makeApplication())
    const state = computeGameState(contextOf({ applications }))

    // 10 applications (100) plus the one day that cleared the goal (15).
    expect(state.xp).toBe(115)
    expect(state.level).toBe(2)
    expect(state.earnedCount).toBeGreaterThanOrEqual(2)
    expect(state.breakdown.every((line) => line.xp > 0)).toBe(true)
  })
})
