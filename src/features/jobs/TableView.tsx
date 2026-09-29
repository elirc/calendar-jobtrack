import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { ArrowDown, ArrowUp, ExternalLink, Star } from 'lucide-react'
import type { JobApplication, JobStage } from '@/types'
import { JOB_STAGES } from '@/types'
import { cn } from '@/lib/cn'
import { fromDateKey, relativeDayLabel } from '@/lib/date'
import { StageBadge } from '@/components/ui/StageBadge'
import { STAGE_META } from './stageMeta'

type SortKey = 'company' | 'role' | 'stage' | 'appliedDate' | 'source' | 'lastActivity'

interface TableViewProps {
  applications: JobApplication[]
  onOpen: (app: JobApplication) => void
  onStageChange: (app: JobApplication, stage: JobStage) => void
  onToggleStar: (id: string) => void
}

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: 'company', label: 'Company' },
  { key: 'role', label: 'Role', className: 'hidden md:table-cell' },
  { key: 'stage', label: 'Stage' },
  { key: 'appliedDate', label: 'Applied' },
  { key: 'source', label: 'Source', className: 'hidden lg:table-cell' },
  { key: 'lastActivity', label: 'Last activity', className: 'hidden lg:table-cell' },
]

function lastActivityOf(app: JobApplication): string {
  return app.history.reduce((max, h) => (h.date > max ? h.date : max), app.appliedDate)
}

export function TableView({ applications, onOpen, onStageChange, onToggleStar }: TableViewProps) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({
    key: 'appliedDate',
    dir: -1,
  })

  const rows = useMemo(() => {
    const value = (app: JobApplication): string => {
      switch (sort.key) {
        case 'company':
          return app.company.toLowerCase()
        case 'role':
          return app.role.toLowerCase()
        case 'stage':
          return String(JOB_STAGES.indexOf(app.stage)).padStart(2, '0')
        case 'source':
          return app.source.toLowerCase()
        case 'lastActivity':
          return lastActivityOf(app)
        default:
          return app.appliedDate
      }
    }
    return [...applications].sort((a, b) => value(a).localeCompare(value(b)) * sort.dir)
  }, [applications, sort])

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }))

  return (
    <div className="min-h-0 flex-1 overflow-auto px-4 pb-4 sm:px-6">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead className="sticky top-0 z-10">
          <tr>
            <th className="w-8 border-b border-line bg-surface px-2 py-2" />
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                className={cn(
                  'border-b border-line bg-surface px-3 py-2 text-left text-[12px] font-medium text-ink-muted',
                  col.className,
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleSort(col.key)}
                  className="inline-flex items-center gap-1 transition hover:text-ink"
                >
                  {col.label}
                  {sort.key === col.key ? (
                    sort.dir === 1 ? (
                      <ArrowUp size={11} />
                    ) : (
                      <ArrowDown size={11} />
                    )
                  ) : null}
                </button>
              </th>
            ))}
            <th className="w-10 border-b border-line bg-surface px-2 py-2" />
          </tr>
        </thead>

        <tbody>
          {rows.map((app) => (
            <tr
              key={app.id}
              onClick={() => onOpen(app)}
              className="cursor-pointer transition hover:bg-surface-2"
            >
              <td className="border-b border-line px-2 py-2">
                <button
                  type="button"
                  aria-label={app.starred ? 'Unstar' : 'Star'}
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggleStar(app.id)
                  }}
                  className={cn(
                    'rounded p-0.5 transition',
                    app.starred ? 'text-[var(--series-4)]' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  <Star size={13} fill={app.starred ? 'currentColor' : 'none'} />
                </button>
              </td>

              <td className="max-w-40 border-b border-line px-3 py-2">
                <div className="truncate font-medium text-ink">
                  {app.company.trim() || 'Untitled'}
                </div>
                <div className="truncate text-[11px] text-ink-muted md:hidden">{app.role}</div>
              </td>

              <td className="hidden max-w-48 truncate border-b border-line px-3 py-2 text-ink-2 md:table-cell">
                {app.role}
              </td>

              <td className="border-b border-line px-3 py-2">
                {/* Inline stage change keeps the table usable without opening a row. */}
                <select
                  value={app.stage}
                  aria-label={`Stage for ${app.company || 'application'}`}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onStageChange(app, e.target.value as JobStage)}
                  className="cursor-pointer appearance-none rounded-full border border-line bg-surface-2 py-0.5 pl-5 pr-2 text-[11px] font-medium text-ink-2"
                  style={{
                    backgroundImage: `radial-gradient(circle at 0.65rem 50%, ${STAGE_META[app.stage].color} 0.2rem, transparent 0.21rem)`,
                  }}
                >
                  {JOB_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {STAGE_META[stage].label}
                    </option>
                  ))}
                </select>
              </td>

              <td className="whitespace-nowrap border-b border-line px-3 py-2 text-ink-2 tabular">
                {format(fromDateKey(app.appliedDate), 'd MMM yy')}
              </td>

              <td className="hidden max-w-32 truncate border-b border-line px-3 py-2 text-ink-2 lg:table-cell">
                {app.source || '—'}
              </td>

              <td className="hidden whitespace-nowrap border-b border-line px-3 py-2 text-ink-muted lg:table-cell">
                {relativeDayLabel(fromDateKey(lastActivityOf(app)))}
              </td>

              <td className="border-b border-line px-2 py-2">
                {app.url ? (
                  <a
                    href={app.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label="Open posting"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex rounded p-1 text-ink-muted transition hover:text-accent"
                  >
                    <ExternalLink size={13} />
                  </a>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* The badge legend keeps stage identity readable without the select open. */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {JOB_STAGES.map((stage) => (
          <StageBadge key={stage} stage={stage} />
        ))}
      </div>
    </div>
  )
}
