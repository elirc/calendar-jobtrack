import { CheckCircle2, Flame, Plus, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { Streaks } from '@/features/stats/analytics'

interface DailyGoalStripProps {
  streaks: Streaks
  dailyGoal: number
  activeCount: number
  onQuickAdd: () => void
}

export function DailyGoalStrip({
  streaks,
  dailyGoal,
  activeCount,
  onQuickAdd,
}: DailyGoalStripProps) {
  const goal = Math.max(1, dailyGoal)
  const progress = Math.min(1, streaks.todayCount / goal)
  const remaining = Math.max(0, goal - streaks.todayCount)

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-line bg-surface px-4 py-3">
      <div className="min-w-44 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-medium text-ink-2">Today&apos;s goal</span>
          <span className="text-[13px] text-ink-muted tabular">
            {streaks.todayCount} / {goal}
          </span>
        </div>

        {/* Meter: the unfilled track is a lighter step of the fill's own ramp. */}
        <div
          className="mt-1.5 h-2 overflow-hidden rounded-full"
          style={{ background: 'color-mix(in oklab, var(--accent) 18%, var(--surface-3))' }}
          role="progressbar"
          aria-valuenow={streaks.todayCount}
          aria-valuemin={0}
          aria-valuemax={goal}
          aria-label="Applications sent today"
        >
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{
              width: `${progress * 100}%`,
              background: streaks.todayMet ? 'var(--good)' : 'var(--accent)',
            }}
          />
        </div>

        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
          {streaks.todayMet ? (
            <>
              <CheckCircle2 size={12} style={{ color: 'var(--good)' }} />
              Goal met — anything else today is a bonus.
            </>
          ) : (
            <>
              {remaining} more to keep the streak alive.
            </>
          )}
        </p>
      </div>

      <Stat
        icon={<Flame size={15} style={{ color: 'var(--series-2)' }} />}
        label="Streak"
        value={streaks.current}
        unit={streaks.current === 1 ? 'day' : 'days'}
      />
      <Stat
        icon={<Trophy size={15} style={{ color: 'var(--series-4)' }} />}
        label="Best"
        value={streaks.longest}
        unit={streaks.longest === 1 ? 'day' : 'days'}
      />
      <Stat label="In play" value={activeCount} unit="live" />

      <Button variant="primary" size="sm" onClick={onQuickAdd} className="ml-auto">
        <Plus size={15} />
        Log application
      </Button>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
  unit,
}: {
  icon?: React.ReactNode
  label: string
  value: number
  unit: string
}) {
  return (
    <div className={cn('min-w-16')}>
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
        {icon}
        {label}
      </div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span className="text-xl font-semibold text-ink">{value}</span>
        <span className="text-[11px] text-ink-muted">{unit}</span>
      </div>
    </div>
  )
}
