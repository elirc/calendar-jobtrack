import { useRef, useState } from 'react'
import { Download, Plus, Trash2, Upload, Wand2, X } from 'lucide-react'
import type { CalendarView, ThemeChoice } from '@/types'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Select, TextInput } from '@/components/ui/Field'
import { Segmented } from '@/components/ui/Segmented'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { toast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { formatHourLabel } from '@/lib/date'
import {
  applicationsToCsv,
  buildBackup,
  downloadCsv,
  downloadJson,
  parseBackup,
} from '@/lib/backup'
import { buildDemoData } from '@/lib/demo'
import { DEFAULT_CATEGORIES, useCalendar } from '@/store/calendar'
import { useJobs } from '@/store/jobs'
import { DEFAULT_SETTINGS, pickSettings, useSettings } from '@/store/settings'
import { SLOT_CHOICES, slotColor } from '@/features/calendar/colors'

export function SettingsPage() {
  const settings = useSettings()
  const update = useSettings((s) => s.update)
  const replaceSettings = useSettings((s) => s.replaceAll)

  const categories = useCalendar((s) => s.categories)
  const addCategory = useCalendar((s) => s.addCategory)
  const updateCategory = useCalendar((s) => s.updateCategory)
  const deleteCategory = useCalendar((s) => s.deleteCategory)
  const events = useCalendar((s) => s.events)
  const replaceCalendar = useCalendar((s) => s.replaceAll)
  const clearCalendar = useCalendar((s) => s.clearAll)

  const applications = useJobs((s) => s.applications)
  const replaceJobs = useJobs((s) => s.replaceAll)
  const clearJobs = useJobs((s) => s.clearAll)

  const fileRef = useRef<HTMLInputElement>(null)
  const [newCategory, setNewCategory] = useState('')
  const [confirm, setConfirm] = useState<'clear' | 'demo' | null>(null)

  const handleExport = () => {
    downloadJson(
      `questboard-backup-${new Date().toISOString().slice(0, 10)}.json`,
      buildBackup({ settings: pickSettings(settings), categories, events, applications }),
    )
    toast({ title: 'Backup downloaded' })
  }

  const handleImport = async (file: File) => {
    const result = parseBackup(await file.text())
    if (!result.ok) {
      toast({ title: 'Import failed', body: result.error, ttl: 8000 })
      return
    }
    const { backup } = result
    replaceSettings({ ...DEFAULT_SETTINGS, ...backup.settings })
    replaceCalendar({ events: backup.events, categories: backup.categories })
    replaceJobs(backup.applications)
    toast({
      title: 'Backup restored',
      body: `${backup.applications.length} applications and ${backup.events.length} calendar entries.`,
    })
  }

  const loadDemo = () => {
    const demo = buildDemoData()
    replaceCalendar({ events: demo.events, categories: DEFAULT_CATEGORIES })
    replaceJobs(demo.applications)
    setConfirm(null)
    toast({
      title: 'Sample data loaded',
      body: `${demo.applications.length} applications across the last five months.`,
      tone: 'reward',
    })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
      <h1 className="text-[17px] font-semibold tracking-tight">Settings</h1>

      <Section title="You" description="Only used to personalise headings. Nothing leaves this device.">
        <Field label="Display name">
          {(id) => (
            <TextInput
              id={id}
              value={settings.displayName}
              placeholder="Optional"
              onChange={(e) => update('displayName', e.target.value)}
            />
          )}
        </Field>

        <Field label="Theme">
          {() => (
            <Segmented
              value={settings.theme}
              onChange={(v) => update('theme', v as ThemeChoice)}
              options={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
              ]}
            />
          )}
        </Field>
      </Section>

      <Section title="Calendar" description="How the grid is laid out and labelled.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Week starts on">
            {(id) => (
              <Select
                id={id}
                value={String(settings.weekStartsOn)}
                onChange={(e) => update('weekStartsOn', Number(e.target.value) as 0 | 1)}
              >
                <option value="0">Sunday</option>
                <option value="1">Monday</option>
              </Select>
            )}
          </Field>

          <Field label="Default view">
            {(id) => (
              <Select
                id={id}
                value={settings.defaultView}
                onChange={(e) => update('defaultView', e.target.value as CalendarView)}
              >
                <option value="month">Month</option>
                <option value="week">Week</option>
                <option value="day">Day</option>
                <option value="agenda">Agenda</option>
              </Select>
            )}
          </Field>

          <Field label="Day starts at">
            {(id) => (
              <Select
                id={id}
                value={String(settings.dayStartHour)}
                onChange={(e) => update('dayStartHour', Number(e.target.value))}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {formatHourLabel(h, settings.use24Hour)}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <Field label="Day ends at">
            {(id) => (
              <Select
                id={id}
                value={String(settings.dayEndHour)}
                onChange={(e) => update('dayEndHour', Number(e.target.value))}
              >
                {Array.from({ length: 24 }, (_, h) => h + 1).map((h) => (
                  <option key={h} value={h}>
                    {h === 24 ? 'Midnight' : formatHourLabel(h, settings.use24Hour)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>

        <div className="space-y-2.5 pt-1">
          <Checkbox
            label="Use a 24-hour clock"
            checked={settings.use24Hour}
            onChange={(e) => update('use24Hour', e.target.checked)}
          />
          <Checkbox
            label="Show week numbers in month view"
            checked={settings.showWeekNumbers}
            onChange={(e) => update('showWeekNumbers', e.target.checked)}
          />
        </div>
      </Section>

      <Section
        title="Categories"
        description="Colours come from a fixed eight-slot palette that stays legible in both themes."
      >
        <ul className="space-y-2">
          {categories.map((category) => (
            <li key={category.id} className="flex flex-wrap items-center gap-2">
              <TextInput
                value={category.name}
                aria-label="Category name"
                onChange={(e) => updateCategory(category.id, { name: e.target.value })}
                className="w-40 shrink-0"
              />

              <div className="flex gap-1">
                {SLOT_CHOICES.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    aria-label={`Colour slot ${slot}`}
                    aria-pressed={category.slot === slot}
                    onClick={() => updateCategory(category.id, { slot })}
                    className={cn(
                      'h-5 w-5 rounded-full transition',
                      category.slot === slot && 'ring-2 ring-offset-2',
                    )}
                    style={{
                      background: slotColor(slot),
                      // @ts-expect-error -- CSS custom properties are valid here.
                      '--tw-ring-color': slotColor(slot),
                      '--tw-ring-offset-color': 'var(--surface)',
                    }}
                  />
                ))}
              </div>

              <Checkbox
                label="Visible"
                checked={!category.hidden}
                onChange={(e) => updateCategory(category.id, { hidden: !e.target.checked })}
                className="ml-1"
              />

              <Button
                size="icon"
                variant="ghost"
                aria-label={`Delete ${category.name}`}
                disabled={categories.length <= 1}
                title={
                  categories.length <= 1
                    ? 'At least one category is required'
                    : 'Delete — its entries move to the first category'
                }
                onClick={() => deleteCategory(category.id)}
                className="ml-auto"
              >
                <X size={15} />
              </Button>
            </li>
          ))}
        </ul>

        <div className="flex gap-2 pt-1">
          <TextInput
            value={newCategory}
            placeholder="New category name"
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || !newCategory.trim()) return
              e.preventDefault()
              addCategory(newCategory.trim(), (categories.length % 8) + 1)
              setNewCategory('')
            }}
          />
          <Button
            disabled={!newCategory.trim()}
            onClick={() => {
              addCategory(newCategory.trim(), (categories.length % 8) + 1)
              setNewCategory('')
            }}
          >
            <Plus size={15} />
            Add
          </Button>
        </div>
      </Section>

      <Section title="Job hunt" description="The targets that drive streaks, badges and nudges.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Daily application goal"
            hint="A day counts toward your streak once you hit this."
          >
            {(id) => (
              <TextInput
                id={id}
                type="number"
                min={1}
                max={50}
                value={settings.dailyGoal}
                onChange={(e) => update('dailyGoal', Math.max(1, Number(e.target.value) || 1))}
              />
            )}
          </Field>

          <Field label="Flag as quiet after" hint="Days without activity before a nudge.">
            {(id) => (
              <TextInput
                id={id}
                type="number"
                min={3}
                max={120}
                value={settings.stalePeriodDays}
                onChange={(e) =>
                  update('stalePeriodDays', Math.max(3, Number(e.target.value) || 14))
                }
              />
            )}
          </Field>
        </div>

        <Checkbox
          label="Add a calendar placeholder when an application reaches interview"
          checked={settings.autoScheduleInterviews}
          onChange={(e) => update('autoScheduleInterviews', e.target.checked)}
        />
      </Section>

      <Section
        title="Data"
        description="Everything is stored in this browser only. Export regularly if it matters."
      >
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleExport}>
            <Download size={15} />
            Export backup
          </Button>

          <Button
            onClick={() => {
              downloadCsv(
                `applications-${new Date().toISOString().slice(0, 10)}.csv`,
                applicationsToCsv(applications),
              )
              toast({ title: 'CSV downloaded' })
            }}
            disabled={applications.length === 0}
          >
            <Download size={15} />
            Applications as CSV
          </Button>

          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={15} />
            Import backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleImport(file)
              e.target.value = ''
            }}
          />

          <Button onClick={() => setConfirm('demo')}>
            <Wand2 size={15} />
            Load sample data
          </Button>

          <Button
            variant="danger"
            className="ml-auto"
            onClick={() => setConfirm('clear')}
            disabled={applications.length === 0 && events.length === 0}
          >
            <Trash2 size={15} />
            Delete everything
          </Button>
        </div>

        <p className="text-[11px] text-ink-muted">
          {applications.length} applications · {events.length} calendar entries ·{' '}
          {categories.length} categories
        </p>
      </Section>

      <ConfirmDialog
        open={confirm === 'clear'}
        title="Delete all data?"
        body="Every calendar entry and application will be permanently removed from this browser. Export a backup first if you might want it back."
        confirmLabel="Delete everything"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          clearCalendar()
          clearJobs()
          setConfirm(null)
          toast({ title: 'All data cleared' })
        }}
      />

      <ConfirmDialog
        open={confirm === 'demo'}
        title="Replace your data with the sample set?"
        body="Sample data overwrites the current calendar and applications so the charts have something to show. Export a backup first if you have real entries."
        confirmLabel="Load sample data"
        onCancel={() => setConfirm(null)}
        onConfirm={loadDemo}
      />
    </div>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="card space-y-4 p-4 sm:p-5">
      <div>
        <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-0.5 text-[12px] text-ink-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  )
}

