# Worked implementation and examples

[Course index](README.md)

## Before and after

**Before:** Backup parsing checked only outer arrays/settings presence, so malformed events, recurrence, application history or duplicate IDs could reach the stores.

**After:** Backup parsing validates supported version, settings, category/event/application IDs, real dates, recurrence bounds, nested history and salary relationships before approving replacement.

## Predict this example

A backup created by buildBackup still imports. Change an event start to 2026-02-30T09:00, set recurrence interval to zero, duplicate an ID, empty required application history or invert salary bounds: parseBackup returns an error before store replacement.

Before running anything, write the exact expected stored values and visible response. Include ids or record counts where they matter. Then run the focused tests and reproduce the matching UI/API action. Do not settle for seeing a success message: inspect the authoritative stored result as well.

## Actual implementation excerpt

The lines below are the ones Astra changed (compare `AstraOrganized2/astrafinalplan/implementation/batch04/backups/73/src/lib/backup.ts` with `diff --strip-trailing-cr -w`): `parseBackup` returns a discriminated `ParseResult` instead of throwing, checks the version strictly, and hands the candidate to `validateBackupRecords` before anything is replaced. The file is shown in the repository's single-quote, no-semicolon style. The linked source is authoritative if you later edit the project.

```typescript
// src/lib/backup.ts:38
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
```

## How to reason through the code

1. Identify the inputs. Distinguish data supplied by a caller from state read from storage or a trusted context.
2. Find the guard clauses. For each early return or thrown error, describe which invariant it protects and whether anything has already been written.
3. Find the candidate state or query. Explain whether it mutates an existing object or constructs a replacement.
4. Locate the persistence operation. For asynchronous code, follow the promise through success and rejection; for transactions, check that all related writes use the same transaction object.
5. Find the output or state publication. Ask what a repeated invocation would do after the first invocation succeeds.

Use this project-specific reasoning as your guide:

Casting JSON to Backup tells TypeScript to trust the programmer; it does not inspect the file. A valid outer object can still contain events:[null] or recurrence.interval=0. The latter can break recurrence generation or create excessive work. Validate nested values at the import boundary before passing them to any replaceAll action.

Duplicate IDs are a data-integrity problem even when every individual row is otherwise valid. React keys, store updates and references all rely on identity. The validator checks uniqueness within each record collection and each application history. It validates real calendar dates and increasing local event times without converting local appointments into UTC instants. An unknown category ID remains compatible with the existing display fallback.

The parser is pure: it returns either a validated backup or an error. Purity makes malformed cases easy to test without touching storage. Actual replacement still spans multiple localStorage-backed stores; validating first prevents malformed input from causing partial replacement, but a quota failure during later writes is a separate atomicity problem. A future redesign could store one versioned document or use one IndexedDB transaction.

## Three variations to work through

**Normal variation — round trip.** Export a backup, import it unchanged. Predict: `ok: true`, the toast reports the same counts, and `localStorage` values are byte-identical to before the import. Compare with the browser devtools Application tab.

**Invalid variation — the wrong version.** Edit the file's `version` to `0`, then to `99`. Predict the two messages (`That backup is version 0, which this build cannot read.` and the same for 99) and that no store changed. Then remove `categories`: predict which check fires first.

**Boundary variation — a failure between stores.** In the console, wrap `localStorage.setItem` so the second call throws, import a valid file, reload. Predict which of settings, calendar and jobs survived; then read chapter 7 boundary 5 and exercise 3.

## Executable examples

These are the actual regression tests in [src/lib/backup.test.ts](../src/lib/backup.test.ts). Read each test as arrange → act → assert. Setup creates a controlled initial state, the action exercises the application code, and assertions compare observable behavior with an independently stated expectation.

```typescript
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
```

## Explain it back

Give a five-minute walkthrough: the original problem, one invariant, the exact changed function, the most revealing failure test, and one remaining limitation. You should be able to explain why the implementation is correct for the worked example without reading the code aloud line by line.
