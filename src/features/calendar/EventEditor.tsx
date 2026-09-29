import { useEffect, useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { Category, DateKey, Recurrence, RecurrenceFreq } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Select, TextArea, TextInput } from '@/components/ui/Field'
import { Segmented } from '@/components/ui/Segmented'
import { cn } from '@/lib/cn'
import { ensureAfter, joinLocal, splitLocal } from '@/lib/date'
import { DEFAULT_RECURRENCE, type NewEvent } from '@/store/calendar'
import { slotColor } from './colors'

export type EditScope = 'occurrence' | 'series'

export interface EventEditorTarget {
  mode: 'create' | 'edit'
  draft: NewEvent
  /** Present when editing — the stored event behind the occurrence. */
  eventId?: string
  /** The occurrence date the user clicked, for scoped edits. */
  occurrenceDate?: DateKey
  isRecurring: boolean
}

interface EventEditorProps {
  target: EventEditorTarget | null
  categories: Category[]
  weekStartsOn: 0 | 1
  onClose: () => void
  onSave: (draft: NewEvent, scope: EditScope) => void
  onDelete: (scope: EditScope) => void
}

const FREQ_OPTIONS: { value: RecurrenceFreq | 'none'; label: string }[] = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
]

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function EventEditor({
  target,
  categories,
  weekStartsOn,
  onClose,
  onSave,
  onDelete,
}: EventEditorProps) {
  const [draft, setDraft] = useState<NewEvent | null>(null)
  const [scope, setScope] = useState<EditScope>('series')

  useEffect(() => {
    setDraft(target ? { ...target.draft } : null)
    setScope('series')
  }, [target])

  const weekdayOrder = useMemo(
    () => Array.from({ length: 7 }, (_, i) => (i + weekStartsOn) % 7),
    [weekStartsOn],
  )

  if (!target || !draft) return null

  const patch = (next: Partial<NewEvent>) => setDraft((d) => (d ? { ...d, ...next } : d))
  const start = splitLocal(draft.start)
  const end = splitLocal(draft.end)
  // Held in a local so the null check survives into the render callbacks below.
  const recurrence = draft.recurrence

  const setRecurrence = (next: Recurrence | null) => patch({ recurrence: next })

  const handleSave = () => {
    onSave({ ...draft, end: ensureAfter(draft.start, draft.end) }, scope)
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={target.mode === 'create' ? 'New entry' : 'Edit entry'}
      subtitle={
        target.isRecurring
          ? 'This entry is part of a repeating series.'
          : undefined
      }
      footer={
        <>
          {target.mode === 'edit' ? (
            <Button variant="danger" className="mr-auto" onClick={() => onDelete(scope)}>
              <Trash2 size={15} />
              Delete
            </Button>
          ) : null}
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSave}>
            {target.mode === 'create' ? 'Add entry' : 'Save changes'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {target.mode === 'edit' && target.isRecurring ? (
          <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
            <span className="text-[13px] text-ink-2">Apply changes to</span>
            <Segmented
              size="sm"
              value={scope}
              onChange={setScope}
              options={[
                { value: 'occurrence', label: 'This entry only' },
                { value: 'series', label: 'The whole series' },
              ]}
            />
          </div>
        ) : null}

        <Field label="Title">
          {(id) => (
            <TextInput
              id={id}
              data-autofocus
              value={draft.title}
              placeholder="What is it?"
              onChange={(e) => patch({ title: e.target.value })}
            />
          )}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            {(id) => (
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{
                    background: slotColor(
                      categories.find((c) => c.id === draft.categoryId)?.slot ?? 1,
                    ),
                  }}
                />
                <Select
                  id={id}
                  value={draft.categoryId}
                  onChange={(e) => patch({ categoryId: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </Field>

          <Field label="Location">
            {(id) => (
              <TextInput
                id={id}
                value={draft.location}
                placeholder="Room, link, address…"
                onChange={(e) => patch({ location: e.target.value })}
              />
            )}
          </Field>
        </div>

        <Checkbox
          label="All day"
          checked={draft.allDay}
          onChange={(e) => {
            const allDay = e.target.checked
            patch({
              allDay,
              start: allDay ? `${start.date}T00:00` : joinLocal(start.date, '09:00'),
              end: allDay ? `${end.date}T23:59` : joinLocal(end.date, '10:00'),
            })
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts">
            {(id) => (
              <div className="flex gap-2">
                <TextInput
                  id={id}
                  type="date"
                  value={start.date}
                  onChange={(e) => {
                    const nextStart = joinLocal(e.target.value, start.time)
                    patch({ start: nextStart, end: ensureAfter(nextStart, draft.end, 60) })
                  }}
                />
                {!draft.allDay ? (
                  <TextInput
                    type="time"
                    className="w-28"
                    value={start.time}
                    onChange={(e) => {
                      const nextStart = joinLocal(start.date, e.target.value)
                      patch({ start: nextStart, end: ensureAfter(nextStart, draft.end, 60) })
                    }}
                  />
                ) : null}
              </div>
            )}
          </Field>

          <Field label="Ends">
            {(id) => (
              <div className="flex gap-2">
                <TextInput
                  id={id}
                  type="date"
                  value={end.date}
                  onChange={(e) => patch({ end: joinLocal(e.target.value, end.time) })}
                />
                {!draft.allDay ? (
                  <TextInput
                    type="time"
                    className="w-28"
                    value={end.time}
                    onChange={(e) => patch({ end: joinLocal(end.date, e.target.value) })}
                  />
                ) : null}
              </div>
            )}
          </Field>
        </div>

        {/* Editing one occurrence must not rewrite the series rule. */}
        {scope === 'series' ? (
          <div className="space-y-3 rounded-lg border border-line p-3">
            <Field label="Repeat">
              {(id) => (
                <Select
                  id={id}
                  value={recurrence?.freq ?? 'none'}
                  onChange={(e) => {
                    const value = e.target.value as RecurrenceFreq | 'none'
                    setRecurrence(
                      value === 'none'
                        ? null
                        : { ...(recurrence ?? DEFAULT_RECURRENCE), freq: value },
                    )
                  }}
                >
                  {FREQ_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            {recurrence ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Every">
                    {(id) => (
                      <div className="flex items-center gap-2">
                        <TextInput
                          id={id}
                          type="number"
                          min={1}
                          max={99}
                          className="w-20"
                          value={recurrence.interval}
                          onChange={(e) =>
                            setRecurrence({
                              ...recurrence,
                              interval: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                        />
                        <span className="text-sm text-ink-muted">
                          {unitLabel(recurrence.freq, recurrence.interval)}
                        </span>
                      </div>
                    )}
                  </Field>

                  <Field label="Until" hint="Leave blank to repeat indefinitely.">
                    {(id) => (
                      <TextInput
                        id={id}
                        type="date"
                        value={recurrence.until ?? ''}
                        onChange={(e) =>
                          setRecurrence({ ...recurrence, until: e.target.value || null })
                        }
                      />
                    )}
                  </Field>
                </div>

                {recurrence.freq === 'weekly' ? (
                  <div className="space-y-1.5">
                    <p className="text-[13px] font-medium text-ink-2">On days</p>
                    <div className="flex gap-1">
                      {weekdayOrder.map((day) => {
                        const active = recurrence.byWeekday.includes(day)
                        return (
                          <button
                            key={day}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              const list = recurrence.byWeekday
                              setRecurrence({
                                ...recurrence,
                                byWeekday: active
                                  ? list.filter((d) => d !== day)
                                  : [...list, day].sort(),
                              })
                            }}
                            className={cn(
                              'h-8 w-8 rounded-full border text-[12px] font-medium transition',
                              active
                                ? 'border-transparent bg-accent text-accent-ink'
                                : 'border-line text-ink-2 hover:bg-surface-2',
                            )}
                          >
                            {WEEKDAYS[day]}
                          </button>
                        )
                      })}
                    </div>
                    <p className="text-xs text-ink-muted">
                      No days selected repeats on the start day&apos;s weekday.
                    </p>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        <Field label="Notes">
          {(id) => (
            <TextArea
              id={id}
              rows={3}
              value={draft.notes}
              placeholder="Anything worth remembering…"
              onChange={(e) => patch({ notes: e.target.value })}
            />
          )}
        </Field>
      </div>
    </Modal>
  )
}

function unitLabel(freq: RecurrenceFreq, interval: number): string {
  const plural = interval === 1 ? '' : 's'
  return { daily: `day${plural}`, weekly: `week${plural}`, monthly: `month${plural}`, yearly: `year${plural}` }[
    freq
  ]
}
