import { describe, expect, it } from 'vitest'
import { applicationsToCsv, buildBackup, parseBackup } from './backup'
import { DEFAULT_SETTINGS } from '@/store/settings'
import { DEFAULT_CATEGORIES } from '@/store/calendar'
import { makeApplication, makeEvent } from '@/test/factories'

const validBackup = () =>
  buildBackup({
    settings: DEFAULT_SETTINGS,
    categories: DEFAULT_CATEGORIES,
    events: [makeEvent()],
    applications: [makeApplication()],
  })

describe('parseBackup', () => {
  it('accepts a backup this app produced', () => {
    const result = parseBackup(JSON.stringify(validBackup()))

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.backup.applications).toHaveLength(1)
      expect(result.backup.events).toHaveLength(1)
    }
  })

  it('rejects text that is not JSON', () => {
    const result = parseBackup('not json at all')
    expect(result).toEqual({
      ok: false,
      error: 'That file is not valid JSON.',
    })
  })

  it('rejects a file from another app', () => {
    const result = parseBackup(
      JSON.stringify({ app: 'something-else', version: 1 }),
    )
    expect(result.ok).toBe(false)
  })

  it('rejects a backup written by an older version (no migration path exists)', () => {
    const result = parseBackup(JSON.stringify({ ...validBackup(), version: 0 }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/version 0/)
  })

  it('rejects a backup written by a newer version', () => {
    const result = parseBackup(
      JSON.stringify({ ...validBackup(), version: 99 }),
    )
    expect(result.ok).toBe(false)
  })

  it('rejects a backup missing its applications', () => {
    const { applications: _dropped, ...rest } = validBackup()
    const result = parseBackup(JSON.stringify(rest))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toMatch(/events or applications/)
  })

  it('rejects a backup with no categories', () => {
    const result = parseBackup(
      JSON.stringify({ ...validBackup(), categories: [] }),
    )
    expect(result.ok).toBe(false)
  })
})

describe('applicationsToCsv', () => {
  it('writes a header row plus one row per application', () => {
    const csv = applicationsToCsv([makeApplication(), makeApplication()])
    expect(csv.split('\r\n')).toHaveLength(3)
  })

  it('quotes values containing commas and doubles embedded quotes', () => {
    const csv = applicationsToCsv([
      makeApplication({ company: 'Acme, Inc.', notes: 'They said "maybe"' }),
    ])

    expect(csv).toContain('"Acme, Inc."')
    expect(csv).toContain('"They said ""maybe"""')
  })

  it('joins tags with a semicolon so they survive a comma-delimited file', () => {
    const csv = applicationsToCsv([
      makeApplication({ tags: ['react', 'remote'] }),
    ])
    expect(csv).toContain('react; remote')
  })
})

describe('nested backup validation', () => {
  it('rejects impossible dates, duplicate identities and invalid recurrence before store replacement', () => {
    for (const mutate of [
      (b: ReturnType<typeof validBackup>) => {
        b.events[0].start = '2026-02-30T09:00'
      },
      (b: ReturnType<typeof validBackup>) => {
        b.events.push({ ...b.events[0] })
      },
      (b: ReturnType<typeof validBackup>) => {
        b.events[0].recurrence = {
          freq: 'daily',
          interval: 0,
          byWeekday: [],
          until: null,
        }
      },
      (b: ReturnType<typeof validBackup>) => {
        b.applications[0].history = []
      },
      (b: ReturnType<typeof validBackup>) => {
        b.settings.dayEndHour = b.settings.dayStartHour
      },
      (b: ReturnType<typeof validBackup>) => {
        b.applications[0].salaryMin = 200
        b.applications[0].salaryMax = 100
      },
    ]) {
      const backup = validBackup()
      mutate(backup)
      expect(parseBackup(JSON.stringify(backup)).ok).toBe(false)
    }
  })
  it('rejects nested nonobjects and unsupported older versions without throwing', () => {
    const backup = validBackup()
    for (const extra of [
      { events: [null] },
      { applications: [{ id: 'broken' }] },
      { settings: [] },
      { version: -1 },
    ])
      expect(parseBackup(JSON.stringify({ ...backup, ...extra })).ok).toBe(
        false,
      )
  })
})
