import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { ExternalLink, Plus, Trash2, X } from 'lucide-react'
import type { JobApplication, JobStage, WorkMode } from '@/types'
import { JOB_STAGES } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Select, TextArea, TextInput } from '@/components/ui/Field'
import { StageBadge } from '@/components/ui/StageBadge'
import { fromDateKey, todayKey } from '@/lib/date'
import { emptyJob, useJobs, type NewJob } from '@/store/jobs'
import { SOURCE_SUGGESTIONS, STAGE_META, WORK_MODE_LABELS } from './stageMeta'

interface JobEditorProps {
  open: boolean
  /** `null` opens the editor in create mode. */
  application: JobApplication | null
  onClose: () => void
  onSave: (draft: NewJob) => void
  onDelete?: () => void
}

export function JobEditor({ open, application, onClose, onSave, onDelete }: JobEditorProps) {
  const [draft, setDraft] = useState<NewJob>(emptyJob)
  const [noteText, setNoteText] = useState('')
  const [noteDate, setNoteDate] = useState(todayKey())

  const addHistoryNote = useJobs((s) => s.addHistoryNote)
  const removeHistoryEntry = useJobs((s) => s.removeHistoryEntry)

  useEffect(() => {
    if (!open) return
    setDraft(application ? stripToDraft(application) : emptyJob())
    setNoteText('')
    setNoteDate(todayKey())
  }, [open, application])

  if (!open) return null

  const patch = (next: Partial<NewJob>) => setDraft((d) => ({ ...d, ...next }))
  const canSave = draft.company.trim().length > 0 || draft.role.trim().length > 0

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={application ? 'Edit application' : 'Log an application'}
      subtitle={
        application
          ? `Added ${format(new Date(application.createdAt), 'd MMM yyyy')}`
          : 'Company or role is enough to start — fill in the rest later.'
      }
      footer={
        <>
          {application && onDelete ? (
            <Button variant="danger" className="mr-auto" onClick={onDelete}>
              <Trash2 size={15} />
              Delete
            </Button>
          ) : null}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!canSave} onClick={() => onSave(draft)}>
            {application ? 'Save changes' : 'Log it'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company">
            {(id) => (
              <TextInput
                id={id}
                data-autofocus
                value={draft.company}
                placeholder="Acme Corp"
                onChange={(e) => patch({ company: e.target.value })}
              />
            )}
          </Field>
          <Field label="Role">
            {(id) => (
              <TextInput
                id={id}
                value={draft.role}
                placeholder="Backend Engineer"
                onChange={(e) => patch({ role: e.target.value })}
              />
            )}
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Stage">
            {(id) => (
              <Select
                id={id}
                value={draft.stage}
                onChange={(e) => patch({ stage: e.target.value as JobStage })}
              >
                {JOB_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_META[stage].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Applied on">
            {(id) => (
              <TextInput
                id={id}
                type="date"
                value={draft.appliedDate}
                onChange={(e) => patch({ appliedDate: e.target.value || todayKey() })}
              />
            )}
          </Field>
          <Field label="Source">
            {(id) => (
              <>
                <TextInput
                  id={id}
                  list="qb-source-suggestions"
                  value={draft.source}
                  placeholder="LinkedIn"
                  onChange={(e) => patch({ source: e.target.value })}
                />
                <datalist id="qb-source-suggestions">
                  {SOURCE_SUGGESTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Location">
            {(id) => (
              <TextInput
                id={id}
                value={draft.location}
                placeholder="Manchester"
                onChange={(e) => patch({ location: e.target.value })}
              />
            )}
          </Field>
          <Field label="Work mode">
            {(id) => (
              <Select
                id={id}
                value={draft.workMode}
                onChange={(e) => patch({ workMode: e.target.value as WorkMode })}
              >
                {Object.entries(WORK_MODE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Contact">
            {(id) => (
              <TextInput
                id={id}
                value={draft.contact}
                placeholder="Recruiter name / email"
                onChange={(e) => patch({ contact: e.target.value })}
              />
            )}
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Posting URL">
            {(id) => (
              <div className="flex gap-2">
                <TextInput
                  id={id}
                  type="url"
                  value={draft.url}
                  placeholder="https://…"
                  onChange={(e) => patch({ url: e.target.value })}
                />
                {draft.url ? (
                  <a
                    href={draft.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    title="Open posting"
                    className="inline-flex h-[38px] w-10 shrink-0 items-center justify-center rounded-lg border border-line text-ink-2 transition hover:bg-surface-2"
                  >
                    <ExternalLink size={15} />
                  </a>
                ) : null}
              </div>
            )}
          </Field>

          <Field label="Salary range" hint="Numbers only — used for the range summary.">
            {(id) => (
              <div className="flex items-center gap-2">
                <TextInput
                  id={id}
                  type="number"
                  inputMode="numeric"
                  placeholder="Min"
                  value={draft.salaryMin ?? ''}
                  onChange={(e) =>
                    patch({ salaryMin: e.target.value === '' ? null : Number(e.target.value) })
                  }
                />
                <span className="text-ink-muted">–</span>
                <TextInput
                  type="number"
                  inputMode="numeric"
                  placeholder="Max"
                  value={draft.salaryMax ?? ''}
                  onChange={(e) =>
                    patch({ salaryMax: e.target.value === '' ? null : Number(e.target.value) })
                  }
                />
              </div>
            )}
          </Field>
        </div>

        <Field label="Tags" hint="Comma separated — e.g. typescript, startup, dream-job">
          {(id) => (
            <TextInput
              id={id}
              value={draft.tags.join(', ')}
              placeholder="typescript, remote-first"
              onChange={(e) =>
                patch({
                  tags: e.target.value
                    .split(',')
                    .map((t) => t.trim())
                    .filter(Boolean),
                })
              }
            />
          )}
        </Field>

        <Field label="Notes">
          {(id) => (
            <TextArea
              id={id}
              rows={3}
              value={draft.notes}
              placeholder="Prep notes, salary expectations, who referred you…"
              onChange={(e) => patch({ notes: e.target.value })}
            />
          )}
        </Field>

        {application ? (
          <section className="space-y-2 rounded-lg border border-line p-3">
            <h3 className="text-[13px] font-medium text-ink-2">Activity</h3>

            <ol className="space-y-1.5">
              {application.history.map((entry) => (
                <li key={entry.id} className="flex items-center gap-2 text-[13px]">
                  <span className="w-20 shrink-0 text-ink-muted tabular">
                    {format(fromDateKey(entry.date), 'd MMM yy')}
                  </span>
                  <StageBadge stage={entry.stage} />
                  <span className="min-w-0 flex-1 truncate text-ink-2">{entry.note}</span>
                  {application.history.length > 1 ? (
                    <button
                      type="button"
                      aria-label="Remove entry"
                      onClick={() => removeHistoryEntry(application.id, entry.id)}
                      className="shrink-0 rounded p-0.5 text-ink-muted transition hover:text-critical"
                    >
                      <X size={13} />
                    </button>
                  ) : null}
                </li>
              ))}
            </ol>

            <div className="flex gap-2 pt-1">
              <TextInput
                type="date"
                className="w-36 shrink-0"
                value={noteDate}
                onChange={(e) => setNoteDate(e.target.value || todayKey())}
              />
              <TextInput
                value={noteText}
                placeholder="Follow-up email sent…"
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || !noteText.trim()) return
                  e.preventDefault()
                  addHistoryNote(application.id, noteText.trim(), noteDate)
                  setNoteText('')
                }}
              />
              <Button
                size="icon"
                disabled={!noteText.trim()}
                aria-label="Add activity"
                onClick={() => {
                  addHistoryNote(application.id, noteText.trim(), noteDate)
                  setNoteText('')
                }}
              >
                <Plus size={16} />
              </Button>
            </div>
          </section>
        ) : null}
      </div>
    </Modal>
  )
}

function stripToDraft(app: JobApplication): NewJob {
  const { id: _id, history: _h, createdAt: _c, updatedAt: _u, ...rest } = app
  return rest
}
