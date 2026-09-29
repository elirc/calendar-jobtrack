import type { Achievement, EarnedAchievement, GameContext, JobApplication } from '@/types'
import { isApplied, reachedStage } from '@/features/stats/analytics'

/* ------------------------------------- XP ------------------------------------ */

export const XP_RULES = {
  application: 10,
  screening: 25,
  interview: 60,
  offer: 200,
  goalDay: 15,
  activityNote: 5,
  scheduledEvent: 2,
} as const

export interface XpLine {
  label: string
  detail: string
  xp: number
}

export function xpBreakdown(ctx: GameContext): XpLine[] {
  const applied = ctx.applications.filter(isApplied)
  const screenings = applied.filter((a) => reachedStage(a, 'screening')).length
  const interviews = applied.filter((a) => reachedStage(a, 'interview')).length
  const offers = applied.filter((a) => reachedStage(a, 'offer')).length

  // The first history entry is the automatic "Created" row — not earned effort.
  const notes = ctx.applications.reduce((sum, a) => sum + Math.max(0, a.history.length - 1), 0)
  const goalDays = [...ctx.perDay.values()].filter((n) => n >= Math.max(1, ctx.dailyGoal)).length

  return [
    {
      label: 'Applications sent',
      detail: `${applied.length} × ${XP_RULES.application}`,
      xp: applied.length * XP_RULES.application,
    },
    {
      label: 'Reached screening',
      detail: `${screenings} × ${XP_RULES.screening}`,
      xp: screenings * XP_RULES.screening,
    },
    {
      label: 'Reached interview',
      detail: `${interviews} × ${XP_RULES.interview}`,
      xp: interviews * XP_RULES.interview,
    },
    {
      label: 'Offers received',
      detail: `${offers} × ${XP_RULES.offer}`,
      xp: offers * XP_RULES.offer,
    },
    {
      label: 'Daily goal met',
      detail: `${goalDays} days × ${XP_RULES.goalDay}`,
      xp: goalDays * XP_RULES.goalDay,
    },
    {
      label: 'Activity logged',
      detail: `${notes} updates × ${XP_RULES.activityNote}`,
      xp: notes * XP_RULES.activityNote,
    },
    {
      label: 'Events scheduled',
      detail: `${ctx.events.length} × ${XP_RULES.scheduledEvent}`,
      xp: ctx.events.length * XP_RULES.scheduledEvent,
    },
  ].filter((line) => line.xp > 0)
}

export function totalXp(ctx: GameContext): number {
  return xpBreakdown(ctx).reduce((sum, line) => sum + line.xp, 0)
}

/* ----------------------------------- levels ---------------------------------- */

/** Cumulative XP needed to *reach* a level: 50·L·(L−1). Level 1 starts at 0. */
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1)
}

export const RANKS = [
  'Getting Started',
  'Applicant',
  'Job Seeker',
  'Pipeline Builder',
  'Steady Sender',
  'Interview Ready',
  'Shortlister',
  'Finalist',
  'Closer',
  'Offer Magnet',
] as const

export interface LevelState {
  level: number
  title: string
  xp: number
  /** XP earned inside the current level. */
  intoLevel: number
  /** XP the current level spans. */
  levelSpan: number
  /** 0-1 progress through the current level. */
  progress: number
  nextLevelAt: number
}

export function levelState(xp: number): LevelState {
  let level = 1
  while (xp >= xpForLevel(level + 1) && level < 999) level++

  const base = xpForLevel(level)
  const next = xpForLevel(level + 1)
  const span = next - base

  return {
    level,
    title: RANKS[Math.min(level - 1, RANKS.length - 1)],
    xp,
    intoLevel: xp - base,
    levelSpan: span,
    progress: span > 0 ? (xp - base) / span : 1,
    nextLevelAt: next,
  }
}

/* -------------------------------- achievements ------------------------------- */

const countApplied = (apps: JobApplication[]) => apps.filter(isApplied).length
const countReached = (apps: JobApplication[], stage: Parameters<typeof reachedStage>[1]) =>
  apps.filter((a) => reachedStage(a, stage)).length

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'opening-move',
    name: 'Opening Move',
    description: 'Log your first application.',
    icon: 'Rocket',
    tier: 'bronze',
    progress: (c) => [countApplied(c.applications), 1],
  },
  {
    id: 'double-digits',
    name: 'Double Digits',
    description: 'Send 10 applications.',
    icon: 'Target',
    tier: 'bronze',
    progress: (c) => [countApplied(c.applications), 10],
  },
  {
    id: 'half-century',
    name: 'Half Century',
    description: 'Send 50 applications.',
    icon: 'Medal',
    tier: 'silver',
    progress: (c) => [countApplied(c.applications), 50],
  },
  {
    id: 'centurion',
    name: 'Centurion',
    description: 'Send 100 applications.',
    icon: 'Crown',
    tier: 'gold',
    progress: (c) => [countApplied(c.applications), 100],
  },
  {
    id: 'foot-in-door',
    name: 'Foot in the Door',
    description: 'Reach a screening call.',
    icon: 'Handshake',
    tier: 'bronze',
    progress: (c) => [countReached(c.applications, 'screening'), 1],
  },
  {
    id: 'in-the-room',
    name: 'In the Room',
    description: 'Reach a first interview.',
    icon: 'Users',
    tier: 'silver',
    progress: (c) => [countReached(c.applications, 'interview'), 1],
  },
  {
    id: 'final-round',
    name: 'Final Round',
    description: 'Interview with 5 different companies.',
    icon: 'Trophy',
    tier: 'gold',
    progress: (c) => [countReached(c.applications, 'interview'), 5],
  },
  {
    id: 'offer-letter',
    name: 'Offer Letter',
    description: 'Receive an offer.',
    icon: 'Sparkles',
    tier: 'gold',
    progress: (c) => [countReached(c.applications, 'offer'), 1],
  },
  {
    id: 'warm-up',
    name: 'Warm Up',
    description: 'Hit your daily goal 3 days running.',
    icon: 'Flame',
    tier: 'bronze',
    progress: (c) => [c.longestStreak, 3],
  },
  {
    id: 'week-streak',
    name: 'Full Week',
    description: 'Hit your daily goal 7 days running.',
    icon: 'Zap',
    tier: 'silver',
    progress: (c) => [c.longestStreak, 7],
  },
  {
    id: 'month-streak',
    name: 'Iron Month',
    description: 'Hit your daily goal 30 days running.',
    icon: 'Shield',
    tier: 'gold',
    progress: (c) => [c.longestStreak, 30],
  },
  {
    id: 'busy-day',
    name: 'Blitz',
    description: 'Send 10 applications in a single day.',
    icon: 'TrendingUp',
    tier: 'silver',
    progress: (c) => [Math.max(0, ...c.perDay.values()), 10],
  },
  {
    id: 'wide-net',
    name: 'Wide Net',
    description: 'Apply through 5 different sources.',
    icon: 'Star',
    tier: 'bronze',
    progress: (c) => {
      const sources = new Set(
        c.applications.filter(isApplied).map((a) => a.source.trim().toLowerCase()).filter(Boolean),
      )
      return [sources.size, 5]
    },
  },
  {
    id: 'thick-skin',
    name: 'Thick Skin',
    description: 'Take 10 rejections and keep going.',
    icon: 'Award',
    tier: 'silver',
    progress: (c) => [c.applications.filter((a) => reachedStage(a, 'rejected')).length, 10],
  },
  {
    id: 'organised',
    name: 'Well Planned',
    description: 'Put 20 entries on the calendar.',
    icon: 'CalendarCheck',
    tier: 'bronze',
    progress: (c) => [c.events.length, 20],
  },
  {
    id: 'follow-through',
    name: 'Follow Through',
    description: 'Log 25 pipeline updates.',
    icon: 'ClipboardCheck',
    tier: 'silver',
    progress: (c) => [
      c.applications.reduce((sum, a) => sum + Math.max(0, a.history.length - 1), 0),
      25,
    ],
  },
]

export function evaluateAchievements(ctx: GameContext): EarnedAchievement[] {
  return ACHIEVEMENTS.map((a) => {
    const [current, target] = a.progress(ctx)
    return { ...a, current: Math.min(current, target), target, earned: current >= target }
  })
}

export interface GameState extends LevelState {
  achievements: EarnedAchievement[]
  earnedCount: number
  breakdown: XpLine[]
}

export function computeGameState(ctx: GameContext): GameState {
  const breakdown = xpBreakdown(ctx)
  const xp = breakdown.reduce((sum, line) => sum + line.xp, 0)
  const achievements = evaluateAchievements(ctx)
  return {
    ...levelState(xp),
    achievements,
    earnedCount: achievements.filter((a) => a.earned).length,
    breakdown,
  }
}
