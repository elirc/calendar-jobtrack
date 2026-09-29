import { validateBackupRecords } from './backupValidation'
import type { CalendarEvent, Category, JobApplication, Settings } from '@/types'

export const BACKUP_VERSION = 1

export interface Backup {
  app: 'questboard'
  version: number
  exportedAt: string
  settings: Settings
  categories: Category[]
  events: CalendarEvent[]
  applications: JobApplication[]
}

export function buildBackup(input: {
  settings: Settings
  categories: Category[]
  events: CalendarEvent[]
  applications: JobApplication[]
}): Backup {
  return {
    app: 'questboard',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    ...input,
  }
}

export type ParseResult =
  { ok: true; backup: Backup } | { ok: false; error: string }

/**
 * Validate an uploaded file before it is allowed anywhere near the stores.
 * A partial or foreign file is rejected outright rather than merged, so a bad
 * import can never half-overwrite good data.
 */
export function parseBackup(raw: string): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' }
  }

  if (typeof data !== 'object' || data === null) {
    return { ok: false, error: 'That file does not contain a backup object.' }
  }

  const candidate = data as Partial<Backup>
  if (candidate.app !== 'questboard') {
    return { ok: false, error: 'That backup was not produced by this app.' }
  }
  if (
    typeof candidate.version !== 'number' ||
    candidate.version !== BACKUP_VERSION
  ) {
    return {
      ok: false,
      error: `That backup is version ${String(candidate.version)}, which this build cannot read.`,
    }
  }
  if (
    !Array.isArray(candidate.events) ||
    !Array.isArray(candidate.applications)
  ) {
    return {
      ok: false,
      error: 'The backup is missing its events or applications.',
    }
  }
  if (
    !Array.isArray(candidate.categories) ||
    candidate.categories.length === 0
  ) {
    return {
      ok: false,
      error: 'The backup is missing its calendar categories.',
    }
  }
  if (typeof candidate.settings !== 'object' || candidate.settings === null) {
    return { ok: false, error: 'The backup is missing its settings.' }
  }

  const problem = validateBackupRecords(candidate)
  if (problem) return { ok: false, error: problem }
  return { ok: true, backup: candidate as Backup }
}

export function downloadJson(filename: string, payload: unknown): void {
  triggerDownload(
    filename,
    JSON.stringify(payload, null, 2),
    'application/json',
  )
}

/** CSV of the application list, for spreadsheets. */
export function applicationsToCsv(applications: JobApplication[]): string {
  const headers = [
    'Company',
    'Role',
    'Stage',
    'Applied',
    'Source',
    'Location',
    'Work mode',
    'Salary min',
    'Salary max',
    'Contact',
    'URL',
    'Tags',
    'Notes',
    'Last activity',
  ]

  const rows = applications.map((app) => {
    const lastActivity = app.history.reduce(
      (max, h) => (h.date > max ? h.date : max),
      app.appliedDate,
    )
    return [
      app.company,
      app.role,
      app.stage,
      app.appliedDate,
      app.source,
      app.location,
      app.workMode,
      app.salaryMin ?? '',
      app.salaryMax ?? '',
      app.contact,
      app.url,
      app.tags.join('; '),
      app.notes,
      lastActivity,
    ]
  })

  return [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\r\n')
}

function escapeCsv(value: string | number): string {
  const text = String(value ?? '')
  // Quote anything containing a delimiter, a quote or a newline.
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function downloadCsv(filename: string, csv: string): void {
  // The BOM keeps Excel from mangling non-ASCII characters.
  triggerDownload(filename, `﻿${csv}`, 'text/csv;charset=utf-8')
}

function triggerDownload(
  filename: string,
  contents: string,
  mime: string,
): void {
  const blob = new Blob([contents], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
