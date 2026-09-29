import { useMemo } from 'react'
import { startOfWeek } from 'date-fns'
import {
  Award,
  CalendarCheck,
  ClipboardCheck,
  Crown,
  Flame,
  Handshake,
  Lock,
  Medal,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { EarnedAchievement } from '@/types'
import { cn } from '@/lib/cn'
import { dateKeyRange } from '@/lib/date'
import { useSettings } from '@/store/settings'
import { compactNumber } from '@/components/charts/scale'
import { useGameState } from './useGame'
import { RANKS, xpForLevel } from './rules'

/** Explicit map — a missing icon falls back rather than crashing the page. */
const ICONS: Record<string, LucideIcon> = {
  Award,
  CalendarCheck,
  ClipboardCheck,
  Crown,
  Flame,
  Handshake,
  Medal,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Zap,
}

const TIER_COLOR: Record<EarnedAchievement['tier'], string> = {
  bronze: 'var(--series-2)',
  silver: 'var(--ink-muted)',
  gold: 'var(--series-4)',
}

export function ProgressPage() {
  const game = useGameState()
  const { dailyGoal, weekStartsOn, displayName } = useSettings()

  const weekProgress = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn })
    const days = dateKeyRange(start, new Date())
    const sent = days.reduce((sum, day) => sum + (game.context.perDay.get(day) ?? 0), 0)
    return { sent, target: Math.max(1, dailyGoal) * 7, days: days.length }
  }, [game.context.perDay, dailyGoal, weekStartsOn])

  const earned = game.achievements.filter((a) => a.earned)
  const locked = game.achievements.filter((a) => !a.earned)

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <h1 className="text-[17px] font-semibold tracking-tight">
        {displayName ? `${displayName}'s progress` : 'Progress'}
      </h1>

      {/* Level hero */}
      <section className="card p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium text-ink-muted">Level</p>
            <p className="mt-1 flex items-baseline gap-3">
              <span className="text-5xl font-semibold leading-none text-ink">{game.level}</span>
              <span className="text-base font-medium text-ink-2">{game.title}</span>
            </p>
          </div>

          <div className="text-right">
            <p className="text-[11px] text-ink-muted">Total XP</p>
            <p className="text-xl font-semibold text-ink tabular">{compactNumber(game.xp)}</p>
          </div>
        </div>

        <div
          className="mt-4 h-2.5 overflow-hidden rounded-full"
          style={{ background: 'color-mix(in oklab, var(--accent) 18%, var(--surface-3))' }}
          role="progressbar"
          aria-valuenow={game.intoLevel}
          aria-valuemin={0}
          aria-valuemax={game.levelSpan}
          aria-label={`Progress to level ${game.level + 1}`}
        >
          <div
            className="h-full rounded-full transition-[width] duration-700"
            style={{ width: `${game.progress * 100}%`, background: 'var(--accent)' }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-ink-muted tabular">
          {compactNumber(game.intoLevel)} / {compactNumber(game.levelSpan)} XP to level{' '}
          {game.level + 1}
          {game.level < RANKS.length ? ` — ${RANKS[game.level]}` : ''}
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-[11px] font-medium text-ink-muted">Current streak</p>
          <p className="mt-1 flex items-baseline gap-2">
            <Flame size={20} style={{ color: 'var(--series-2)' }} />
            <span className="text-3xl font-semibold leading-none text-ink">
              {game.streaks.current}
            </span>
            <span className="text-[12px] text-ink-muted">
              {game.streaks.current === 1 ? 'day' : 'days'}
            </span>
          </p>
          <p className="mt-1.5 text-[11px] text-ink-muted">
            Best run: {game.streaks.longest} {game.streaks.longest === 1 ? 'day' : 'days'}
            {game.streaks.todayMet ? ' · today is banked' : ' · today is still open'}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-medium text-ink-muted">This week</p>
          <p className="mt-1 text-3xl font-semibold leading-none text-ink tabular">
            {weekProgress.sent}
            <span className="text-[12px] font-normal text-ink-muted"> / {weekProgress.target}</span>
          </p>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full"
            style={{ background: 'color-mix(in oklab, var(--accent) 18%, var(--surface-3))' }}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, (weekProgress.sent / weekProgress.target) * 100)}%`,
                background:
                  weekProgress.sent >= weekProgress.target ? 'var(--good)' : 'var(--accent)',
              }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted">
            {weekProgress.days} {weekProgress.days === 1 ? 'day' : 'days'} into the week
          </p>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-medium text-ink-muted">Badges</p>
          <p className="mt-1 text-3xl font-semibold leading-none text-ink tabular">
            {game.earnedCount}
            <span className="text-[12px] font-normal text-ink-muted">
              {' '}
              / {game.achievements.length}
            </span>
          </p>
          <p className="mt-1.5 text-[11px] text-ink-muted">
            {locked.length === 0
              ? 'Every badge unlocked. Genuinely impressive.'
              : `Next up: ${nextClosest(locked)?.name ?? '—'}`}
          </p>
        </div>
      </div>

      {/* XP ledger — shows exactly where the number came from. */}
      <section className="card p-4">
        <h2 className="text-[13px] font-semibold text-ink">Where the XP came from</h2>
        {game.breakdown.length === 0 ? (
          <p className="mt-3 text-[12px] text-ink-muted">
            Nothing earned yet. Logging your first application is worth 10 XP.
          </p>
        ) : (
          <table className="mt-3 w-full text-[12px]">
            <tbody>
              {game.breakdown.map((line) => (
                <tr key={line.label} className="border-t border-line first:border-t-0">
                  <td className="py-1.5 text-ink">{line.label}</td>
                  <td className="py-1.5 text-right text-ink-muted tabular">{line.detail}</td>
                  <td className="w-16 py-1.5 text-right font-medium text-ink tabular">
                    {compactNumber(line.xp)}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-line-strong">
                <td className="py-1.5 font-medium text-ink">Total</td>
                <td />
                <td className="py-1.5 text-right font-semibold text-ink tabular">
                  {compactNumber(game.xp)}
                </td>
              </tr>
            </tbody>
          </table>
        )}
        <p className="mt-2 text-[11px] text-ink-muted">
          Level {game.level + 1} unlocks at {compactNumber(xpForLevel(game.level + 1))} XP.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-[13px] font-semibold text-ink">
          Badges{' '}
          <span className="font-normal text-ink-muted">
            ({earned.length} of {game.achievements.length})
          </span>
        </h2>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...earned, ...locked].map((achievement) => (
            <AchievementCard key={achievement.id} achievement={achievement} />
          ))}
        </div>
      </section>
    </div>
  )
}

function AchievementCard({ achievement }: { achievement: EarnedAchievement }) {
  const Icon = ICONS[achievement.icon] ?? Award
  const ratio = achievement.target > 0 ? achievement.current / achievement.target : 0
  const color = TIER_COLOR[achievement.tier]

  return (
    <article
      className={cn(
        'card flex gap-3 p-3.5 transition',
        achievement.earned ? '' : 'opacity-70',
      )}
      style={achievement.earned ? { boxShadow: `inset 0 0 0 1px ${color}` } : undefined}
    >
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
        style={{
          background: achievement.earned
            ? `color-mix(in oklab, ${color} 18%, var(--surface))`
            : 'var(--surface-2)',
          color: achievement.earned ? color : 'var(--ink-muted)',
        }}
      >
        {achievement.earned ? <Icon size={18} /> : <Lock size={15} />}
      </div>

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
          <span className="truncate">{achievement.name}</span>
          <span className="shrink-0 text-[10px] font-normal capitalize text-ink-muted">
            {achievement.tier}
          </span>
        </p>
        <p className="mt-0.5 text-[11px] text-ink-muted">{achievement.description}</p>

        {!achievement.earned ? (
          <>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-3">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.min(100, ratio * 100)}%`, background: color }}
              />
            </div>
            <p className="mt-1 text-[10px] text-ink-muted tabular">
              {achievement.current} / {achievement.target}
            </p>
          </>
        ) : (
          <p className="mt-1.5 text-[10px] font-medium" style={{ color }}>
            Unlocked
          </p>
        )}
      </div>
    </article>
  )
}

/** The locked badge the user is proportionally closest to finishing. */
function nextClosest(locked: EarnedAchievement[]): EarnedAchievement | null {
  if (!locked.length) return null
  return [...locked].sort((a, b) => b.current / b.target - a.current / a.target)[0]
}
