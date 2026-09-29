import { useMemo } from 'react'
import type { GameContext } from '@/types'
import { useJobs } from '@/store/jobs'
import { useCalendar } from '@/store/calendar'
import { useSettings } from '@/store/settings'
import { todayKey } from '@/lib/date'
import { computeStreaks, perDayCounts, type Streaks } from '@/features/stats/analytics'
import { computeGameState, type GameState } from './rules'

export function useGameContext(): GameContext & { streaks: Streaks } {
  const applications = useJobs((s) => s.applications)
  const events = useCalendar((s) => s.events)
  const dailyGoal = useSettings((s) => s.dailyGoal)

  return useMemo(() => {
    const today = todayKey()
    const perDay = perDayCounts(applications)
    const streaks = computeStreaks(perDay, dailyGoal, today)
    return {
      applications,
      events,
      perDay,
      currentStreak: streaks.current,
      longestStreak: streaks.longest,
      dailyGoal,
      today,
      streaks,
    }
  }, [applications, events, dailyGoal])
}

export function useGameState(): GameState & { streaks: Streaks; context: GameContext } {
  const context = useGameContext()
  return useMemo(
    () => ({ ...computeGameState(context), streaks: context.streaks, context }),
    [context],
  )
}
