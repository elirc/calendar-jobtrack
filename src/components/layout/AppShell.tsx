import { useEffect, useRef, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  CalendarDays,
  Briefcase,
  Flame,
  Settings as SettingsIcon,
  Swords,
} from 'lucide-react'
import type { EarnedAchievement } from '@/types'
import { cn } from '@/lib/cn'
import { useGameState } from '@/features/game/useGame'
import { ToastViewport, toast } from '@/components/ui/Toast'

/** Announce a badge the moment its condition first becomes true. */
function useAchievementToasts(achievements: EarnedAchievement[]) {
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    const earned = new Set(achievements.filter((a) => a.earned).map((a) => a.id))
    // The first pass only records what was already unlocked, so opening the
    // app never replays the whole history as notifications.
    if (seen.current === null) {
      seen.current = earned
      return
    }
    for (const achievement of achievements) {
      if (achievement.earned && !seen.current.has(achievement.id)) {
        toast({
          title: `Unlocked — ${achievement.name}`,
          body: achievement.description,
          tone: 'reward',
          ttl: 7000,
        })
      }
    }
    seen.current = earned
  }, [achievements])
}

const NAV = [
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/jobs', label: 'Applications', icon: Briefcase },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
  { to: '/progress', label: 'Progress', icon: Swords },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

export function AppShell({ children }: { children: ReactNode }) {
  const game = useGameState()
  useAchievementToasts(game.achievements)

  return (
    <div className="flex h-full flex-col md:flex-row">
      {/* Desktop rail */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="px-5 py-5">
          <p className="text-[15px] font-semibold tracking-tight">Questboard</p>
          <p className="mt-0.5 text-xs text-ink-muted">Calendar &amp; job hunt</p>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 px-3">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                  isActive
                    ? 'bg-accent-wash text-accent'
                    : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
                )
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        <LevelCard
          level={game.level}
          title={game.title}
          progress={game.progress}
          intoLevel={game.intoLevel}
          span={game.levelSpan}
          streak={game.streaks.current}
        />
      </aside>

      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 md:hidden">
        <p className="text-[15px] font-semibold tracking-tight">Questboard</p>
        <div className="flex items-center gap-3 text-xs text-ink-2">
          <span className="inline-flex items-center gap-1">
            <Flame size={14} style={{ color: 'var(--series-2)' }} />
            <span className="tabular">{game.streaks.current}</span>
          </span>
          <span className="rounded-full bg-surface-2 px-2 py-0.5 font-medium">
            Lv {game.level}
          </span>
        </div>
      </header>

      <main className="min-w-0 flex-1 overflow-y-auto pb-16 md:pb-0">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface md:hidden">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition',
                isActive ? 'text-accent' : 'text-ink-muted',
              )
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <ToastViewport />
    </div>
  )
}

function LevelCard({
  level,
  title,
  progress,
  intoLevel,
  span,
  streak,
}: {
  level: number
  title: string
  progress: number
  intoLevel: number
  span: number
  streak: number
}) {
  return (
    <NavLink
      to="/progress"
      className="m-3 rounded-xl border border-line bg-surface-2 p-3 transition hover:border-line-strong"
    >
      <div className="flex items-baseline justify-between">
        <span className="text-[13px] font-semibold">Level {level}</span>
        <span className="inline-flex items-center gap-1 text-[11px] text-ink-2">
          <Flame size={12} style={{ color: 'var(--series-2)' }} />
          <span className="tabular">{streak}</span>
          <span className="text-ink-muted">day</span>
        </span>
      </div>
      <p className="mt-0.5 text-[11px] text-ink-muted">{title}</p>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${Math.round(progress * 100)}%`, background: 'var(--accent)' }}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-ink-muted tabular">
        {intoLevel.toLocaleString()} / {span.toLocaleString()} XP
      </p>
    </NavLink>
  )
}
