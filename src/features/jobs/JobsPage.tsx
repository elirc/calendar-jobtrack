import { useMemo, useState } from 'react'
import { addDays } from 'date-fns'
import { Briefcase, Search } from 'lucide-react'
import type { JobApplication, JobStage } from '@/types'
import { CLOSED_STAGES } from '@/types'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { Select, TextInput } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/EmptyState'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { toast } from '@/components/ui/Toast'
import { toDateKey, toLocalDateTime } from '@/lib/date'
import { useJobs, type NewJob } from '@/store/jobs'
import { useCalendar } from '@/store/calendar'
import { useSettings } from '@/store/settings'
import { isActive, isApplied } from '@/features/stats/analytics'
import { useGameContext } from '@/features/game/useGame'
import { BoardView } from './BoardView'
import { TableView } from './TableView'
import { JobEditor } from './JobEditor'
import { DailyGoalStrip } from './DailyGoalStrip'
import { STAGE_META } from './stageMeta'

type Layout = 'board' | 'table'
type StatusFilter = 'all' | 'active' | 'closed'

export function JobsPage() {
  const applications = useJobs((s) => s.applications)
  const addApplication = useJobs((s) => s.addApplication)
  const updateApplication = useJobs((s) => s.updateApplication)
  const deleteApplication = useJobs((s) => s.deleteApplication)
  const setStage = useJobs((s) => s.setStage)
  const toggleStar = useJobs((s) => s.toggleStar)

  const addEvent = useCalendar((s) => s.addEvent)
  const categories = useCalendar((s) => s.categories)
  const removeEventsForJob = useCalendar((s) => s.removeEventsForJob)

  const settings = useSettings()
  const { streaks } = useGameContext()

  const [layout, setLayout] = useState<Layout>('board')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [source, setSource] = useState('all')
  const [editing, setEditing] = useState<{ open: boolean; app: JobApplication | null }>({
    open: false,
    app: null,
  })
  const [pendingDelete, setPendingDelete] = useState<JobApplication | null>(null)

  const sources = useMemo(() => {
    const set = new Set(applications.map((a) => a.source.trim()).filter(Boolean))
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [applications])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return applications.filter((app) => {
      if (status === 'active' && !isActive(app)) return false
      if (status === 'closed' && !CLOSED_STAGES.includes(app.stage)) return false
      if (source !== 'all' && app.source.trim() !== source) return false
      if (!needle) return true
      return [app.company, app.role, app.location, app.source, app.notes, app.tags.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [applications, query, status, source])

  /* ---------------------------------- actions --------------------------------- */

  const scheduleInterview = (app: JobApplication) => {
    const category = categories.find((c) => c.id === 'cat_jobhunt') ?? categories[0]
    // A placeholder two days out — the user drags it to the real slot.
    const start = new Date(addDays(new Date(), 2).setHours(10, 0, 0, 0))
    const end = new Date(start.getTime() + 60 * 60_000)

    addEvent({
      title: `Interview — ${app.company.trim() || 'Application'}`,
      notes: [app.role, app.contact].filter(Boolean).join('\n'),
      location: app.url,
      categoryId: category?.id ?? 'cat_personal',
      allDay: false,
      start: toLocalDateTime(start),
      end: toLocalDateTime(end),
      recurrence: null,
      exceptions: [],
      jobId: app.id,
    })

    toast({
      title: 'Interview placeholder added',
      body: `${toDateKey(start)} at 10:00 — open the calendar to set the real time.`,
    })
  }

  const handleStageChange = (app: JobApplication, stage: JobStage) => {
    if (app.stage === stage) return
    setStage(app.id, stage)

    if (stage === 'interview' && settings.autoScheduleInterviews) {
      scheduleInterview(app)
    } else if (stage === 'offer') {
      toast({
        title: 'Offer logged',
        body: `${app.company.trim() || 'That application'} came through. +200 XP.`,
        tone: 'reward',
      })
    } else {
      toast({ title: `Moved to ${STAGE_META[stage].label}`, ttl: 2500 })
    }
  }

  const handleSave = (draft: NewJob) => {
    if (editing.app) {
      const previousStage = editing.app.stage
      // Write everything except the stage first — `setStage` only records a
      // history entry when it sees an actual transition, so the old stage has
      // to still be in place when it runs.
      updateApplication(editing.app.id, { ...draft, stage: previousStage })
      if (draft.stage !== previousStage) {
        setStage(editing.app.id, draft.stage, { note: 'Updated from editor' })
      }
    } else {
      addApplication(draft)
      toast({
        title: 'Application logged',
        body: `+10 XP · ${streaks.todayCount + 1} today`,
        tone: 'reward',
        ttl: 3500,
      })
    }
    setEditing({ open: false, app: null })
  }

  const appliedCount = applications.filter(isApplied).length

  /* ---------------------------------- render ---------------------------------- */

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="space-y-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-[17px] font-semibold tracking-tight">Applications</h1>
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-ink-muted tabular">
            {filtered.length} of {applications.length}
          </span>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <TextInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search company, role, tag…"
                className="h-9 w-52 pl-8"
              />
            </div>

            <Select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              aria-label="Filter by source"
              className="h-9 w-36"
            >
              <option value="all">All sources</option>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>

            <Segmented
              value={status}
              onChange={setStatus}
              options={[
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Live' },
                { value: 'closed', label: 'Closed' },
              ]}
            />

            <Segmented
              value={layout}
              onChange={setLayout}
              options={[
                { value: 'board', label: 'Board' },
                { value: 'table', label: 'Table' },
              ]}
            />
          </div>
        </div>

        <DailyGoalStrip
          streaks={streaks}
          dailyGoal={settings.dailyGoal}
          activeCount={applications.filter(isActive).length}
          onQuickAdd={() => setEditing({ open: true, app: null })}
        />
      </header>

      {applications.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={Briefcase}
            title="No applications yet"
            body="Log the first one and the stats, streaks and badges start filling in."
            action={
              <Button variant="primary" size="sm" onClick={() => setEditing({ open: true, app: null })}>
                Log an application
              </Button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={Search}
            title="Nothing matches those filters"
            body="Try clearing the search box or switching back to All."
            action={
              <Button
                size="sm"
                onClick={() => {
                  setQuery('')
                  setStatus('all')
                  setSource('all')
                }}
              >
                Clear filters
              </Button>
            }
          />
        </div>
      ) : layout === 'board' ? (
        <div className="flex min-h-0 flex-1 flex-col pt-3">
          <BoardView
            applications={filtered}
            stalePeriodDays={settings.stalePeriodDays}
            onOpen={(app) => setEditing({ open: true, app })}
            onStageChange={handleStageChange}
            onToggleStar={toggleStar}
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col pt-3">
          <TableView
            applications={filtered}
            onOpen={(app) => setEditing({ open: true, app })}
            onStageChange={handleStageChange}
            onToggleStar={toggleStar}
          />
        </div>
      )}

      <JobEditor
        open={editing.open}
        application={editing.app}
        onClose={() => setEditing({ open: false, app: null })}
        onSave={handleSave}
        onDelete={editing.app ? () => setPendingDelete(editing.app) : undefined}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this application?"
        body={`${pendingDelete?.company || 'This application'} and its activity history will be removed, along with any calendar entries created from it.`}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            removeEventsForJob(pendingDelete.id)
            deleteApplication(pendingDelete.id)
          }
          setPendingDelete(null)
          setEditing({ open: false, app: null })
        }}
      />

      {/* Keeps the applied total available to screen readers on every layout. */}
      <span className="sr-only" aria-live="polite">
        {appliedCount} applications logged.
      </span>
    </div>
  )
}
