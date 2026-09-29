import { useState } from 'react'
import { format } from 'date-fns'
import { AlarmClock, Star } from 'lucide-react'
import type { JobApplication, JobStage } from '@/types'
import { JOB_STAGES } from '@/types'
import { cn } from '@/lib/cn'
import { daysBetweenKeys, fromDateKey, todayKey } from '@/lib/date'
import { STAGE_META } from './stageMeta'

interface BoardViewProps {
  applications: JobApplication[]
  stalePeriodDays: number
  onOpen: (app: JobApplication) => void
  onStageChange: (app: JobApplication, stage: JobStage) => void
  onToggleStar: (id: string) => void
}

export function BoardView({
  applications,
  stalePeriodDays,
  onOpen,
  onStageChange,
  onToggleStar,
}: BoardViewProps) {
  const [dragging, setDragging] = useState<JobApplication | null>(null)
  const [over, setOver] = useState<JobStage | null>(null)

  return (
    <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto px-4 pb-4 sm:px-6">
      {JOB_STAGES.map((stage) => {
        const meta = STAGE_META[stage]
        const items = applications
          .filter((a) => a.stage === stage)
          .sort(
            (a, b) =>
              Number(b.starred) - Number(a.starred) ||
              b.appliedDate.localeCompare(a.appliedDate),
          )

        return (
          <section
            key={stage}
            onDragOver={(e) => {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (over !== stage) setOver(stage)
            }}
            onDragLeave={() => setOver((s) => (s === stage ? null : s))}
            onDrop={(e) => {
              e.preventDefault()
              setOver(null)
              if (dragging && dragging.stage !== stage) onStageChange(dragging, stage)
              setDragging(null)
            }}
            className={cn(
              'flex w-64 shrink-0 flex-col rounded-xl border transition',
              over === stage ? 'border-accent bg-accent-wash' : 'border-line bg-surface',
            )}
          >
            <header className="flex items-center gap-2 border-b border-line px-3 py-2.5">
              <span
                aria-hidden
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: meta.color }}
              />
              <h2 className="text-[13px] font-semibold text-ink">{meta.label}</h2>
              <span className="ml-auto rounded-full bg-surface-2 px-1.5 text-[11px] text-ink-muted tabular">
                {items.length}
              </span>
            </header>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="px-1 py-6 text-center text-[11px] text-ink-muted">{meta.hint}</p>
              ) : null}

              {items.map((app) => (
                <JobCard
                  key={app.id}
                  app={app}
                  stalePeriodDays={stalePeriodDays}
                  onOpen={() => onOpen(app)}
                  onDragStart={() => setDragging(app)}
                  onToggleStar={() => onToggleStar(app.id)}
                />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function JobCard({
  app,
  stalePeriodDays,
  onOpen,
  onDragStart,
  onToggleStar,
}: {
  app: JobApplication
  stalePeriodDays: number
  onOpen: () => void
  onDragStart: () => void
  onToggleStar: () => void
}) {
  const lastTouch = app.history.reduce((max, h) => (h.date > max ? h.date : max), app.appliedDate)
  const quietDays = daysBetweenKeys(lastTouch, todayKey())
  const stale =
    quietDays >= stalePeriodDays && !['rejected', 'ghosted', 'offer'].includes(app.stage)

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', app.id)
        onDragStart()
      }}
      onClick={onOpen}
      className="cursor-pointer rounded-lg border border-line bg-surface-2 p-2.5 transition hover:border-line-strong"
    >
      <div className="flex items-start gap-1.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-ink">
            {app.company.trim() || 'Untitled company'}
          </p>
          {app.role ? <p className="truncate text-[12px] text-ink-2">{app.role}</p> : null}
        </div>
        <button
          type="button"
          aria-label={app.starred ? 'Unstar' : 'Star'}
          onClick={(e) => {
            e.stopPropagation()
            onToggleStar()
          }}
          className={cn(
            'shrink-0 rounded p-0.5 transition',
            app.starred ? 'text-[var(--series-4)]' : 'text-ink-muted opacity-0 hover:opacity-100',
            app.starred && 'opacity-100',
          )}
        >
          <Star size={13} fill={app.starred ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-muted">
        <span className="tabular">{format(fromDateKey(app.appliedDate), 'd MMM')}</span>
        {app.source ? <span className="truncate">· {app.source}</span> : null}
        {stale ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5"
            style={{ background: 'color-mix(in oklab, var(--serious) 16%, transparent)' }}
            title={`No activity for ${quietDays} days`}
          >
            <AlarmClock size={10} style={{ color: 'var(--serious)' }} />
            <span className="text-ink-2 tabular">{quietDays}d quiet</span>
          </span>
        ) : null}
      </div>

      {app.tags.length ? (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {app.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded bg-surface-3 px-1.5 py-0.5 text-[10px] text-ink-2"
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}
    </article>
  )
}
