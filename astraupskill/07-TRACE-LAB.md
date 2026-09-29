# Trace lab: Calendar + Jobtrack: validate the whole backup

[Course index](README.md) · [Worked change](03-WORKED-CHANGE.md) · [Tests](04-TESTING-AND-DEBUGGING.md)

## Run it before you trace it

The first executable example from chapter 03, so the trace starts from something you have actually run:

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

Run it, watch what it prints, then follow the boundaries below with that exact scenario in mind.

## The concrete case

This lab connects one visible action to the code that accepts or rejects it. Use a disposable dataset and write your prediction before running the operation. The goal is to explain what each boundary contributes, not to memorize a sequence of clicks.

A backup created by buildBackup still imports. Change an event start to 2026-02-30T09:00, set recurrence interval to zero, duplicate an ID, empty required application history or invert salary bounds: parseBackup returns an error before store replacement.

## Write the record before touching the form

The browser stores calendar events, categories, job applications and settings with Zustand/localStorage. Events can recur and reference job IDs. Applications have a current stage plus StageChange history. A Backup contains all four stores, app marker, version and exportedAt.

Make a small table in your own notes with these columns: field, starting value, proposed value, and source of truth. Include identity even when the form does not display it. Include related rows or stored counters when the operation changes more than one fact. Mark a value as derived if the app recomputes it rather than storing it independently.

For example, an edit can change a title while preserving an ID. A status command can keep the same status while producing no new history. An import can contain many rows yet be rejected before any replacement begins. In each case, the meaningful observation is the promised resulting state. A success toast alone cannot establish which fields changed.

## Trace the real call path

### Boundary 1 — the settings page decides what to import

`src/features/settings/SettingsPage.tsx:53` `handleImport(file)` reads the file as text and calls `parseBackup`. Nothing is touched before the result is `ok`; a failure becomes a toast with `result.error` and an 8 s ttl. There is no server: the whole write path is in the browser.

### Boundary 2 — the file is parsed and shape-checked

`src/lib/backup.ts:44` `parseBackup(raw)`: `JSON.parse` in a try/catch (non-JSON -> `ok: false`), then the app signature, then `typeof candidate.version === "number" && candidate.version === BACKUP_VERSION` (line 61), then the presence of `events`, `applications` and a non-empty `categories`. Each failure returns a specific message; no exception escapes.

### Boundary 3 — every record is validated

`src/lib/backupValidation.ts:4` `validateBackupRecords(value)` walks settings, categories, events and applications field by field (`text`, `stamp`, enum checks) and returns the first problem as a string or `null`. It is the runtime equivalent of the TypeScript types in `Backup`, which are erased at runtime; the categoryId referential check in exercise 7 belongs here.

### Boundary 4 — the stores are replaced

Back in `handleImport`: `replaceSettings({ ...DEFAULT_SETTINGS, ...backup.settings })`, `replaceCalendar({ events, categories })`, `replaceJobs(applications)`, three separate zustand `replaceAll` actions (`src/store/*.ts`). Each replaces its slice wholesale; there is no partial merge and no undo.

### Boundary 5 — persistence happens per store, not atomically

Each zustand store persists itself to `localStorage` under its own key on change. Three replacements mean three writes; if the second throws (quota), the first has already been persisted. That is the gap exercise 3 asks you to observe and exercise 4 asks you to close with a single transactional boundary (one versioned value, or one IndexedDB transaction).

### Boundary 6 — the UI reflects the committed state

React re-renders from the stores; the toast reports `applications.length` and `events.length` from the parsed backup, not from the stores. After a reload the page shows whatever `localStorage` holds, which is the only durable truth in this app; compare the two after a simulated failure.

## Predict the regression scenarios

| Scenario from the executable suite | Prediction to write before running |
|---|---|
| accepts a backup this app produced | Initial records, request/input, expected result, and records that must remain unchanged. |
| rejects text that is not JSON | Initial records, request/input, expected result, and records that must remain unchanged. |
| rejects a file from another app | Initial records, request/input, expected result, and records that must remain unchanged. |
| rejects a backup written by a newer version | Initial records, request/input, expected result, and records that must remain unchanged. |
| rejects a backup missing its applications | Initial records, request/input, expected result, and records that must remain unchanged. |
| rejects a backup with no categories | Initial records, request/input, expected result, and records that must remain unchanged. |
| writes a header row plus one row per application | Initial records, request/input, expected result, and records that must remain unchanged. |
| \r\n | Initial records, request/input, expected result, and records that must remain unchanged. |
| quotes values containing commas and doubles embedded quotes | Initial records, request/input, expected result, and records that must remain unchanged. |
| joins tags with a semicolon so they survive a comma-delimited file | Initial records, request/input, expected result, and records that must remain unchanged. |
| rejects impossible dates, duplicate identities and invalid recurrence before store replacement | Initial records, request/input, expected result, and records that must remain unchanged. |
| rejects nested nonobjects and unsupported older versions without throwing | Initial records, request/input, expected result, and records that must remain unchanged. |

Open the test file and identify the arrange, act and assert portions. Arrange creates the synthetic starting state. Act calls the real boundary. Assert reads the observable result. Some tests repeat a call or issue two calls together; explain why a single ordinary call would miss that defect. Tests may share a deliberate fixture within one suite, so read setup and earlier scenario state before copying one case into a standalone script.

## A successful request, described precisely

Start with a valid fixture from the test. Copy the values into your own learning notes rather than copying a personal record. State which fields are required, which may be omitted and which have a special meaning when empty. Execute the operation once. Compare the response with a fresh authoritative read, then compare the UI with that read. If the UI is still loading, wait for the actual expected condition instead of guessing a fixed delay.

Record the stable ID and one changed field. Record at least one field that must remain the same. If the operation creates a child, record the parent ID stored on the child. If it updates an aggregate, compute the expected aggregate by hand. If it restores a backup, count retained, ignored and recreated records according to this project’s documented policy. These observations make a small example reusable when the implementation changes.

## A rejected request, described precisely

Now change one value to a rejected case named in the test suite. Keep everything else identical. Predict where validation fails. Run it and capture both the feedback and the authoritative state afterward. Compare the saved record, related rows and relevant counters with their pre-request values. A controlled error is useful only if the application also preserves the intended state.

Do not assume that all failures have the same status or message. Invalid input, missing records, conflicts and infrastructure errors represent different conditions. Read this app’s handler or parser to see the actual result. Browser-only parsers return a success/error union or throw an import error rather than returning an HTTP status. Translate the same correctness idea into the contract this app actually exposes.

## Read the storage boundary

This app uses Zustand/localStorage. parseBackup is pure and approves records before the calling UI replaces stores. Validation is not a transaction across the later storage writes.

Place a breakpoint immediately before the first write and another after the final write or publish step. On the success path, note what changed between those points. On the rejected-input path, the first write should never be reached when validation promises pre-write rejection. On a transactional failure path, some statements may execute and then roll back; reaching a write statement does not mean its effect committed.

An await marks a place where another operation can run. It does not itself define a transaction. When the test uses Promise.all, sketch request A and request B in two columns. Show where each acquires a lock or reads state. The test should accept either winner while insisting on the same final invariant. For synchronous or browser-only validation, explain why concurrency is outside the tested function rather than borrowing a database explanation that does not apply.

## Explain the design tradeoff

Casting JSON to Backup tells TypeScript to trust the programmer; it does not inspect the file. A valid outer object can still contain events:[null] or recurrence.interval=0. The latter can break recurrence generation or create excessive work. Validate nested values at the import boundary before passing them to any replaceAll action.

Duplicate IDs are a data-integrity problem even when every individual row is otherwise valid. React keys, store updates and references all rely on identity. The validator checks uniqueness within each record collection and each application history. It validates real calendar dates and increasing local event times without converting local appointments into UTC instants. An unknown category ID remains compatible with the existing display fallback.

The parser is pure: it returns either a validated backup or an error. Purity makes malformed cases easy to test without touching storage. Actual replacement still spans multiple localStorage-backed stores; validating first prevents malformed input from causing partial replacement, but a quota failure during later writes is a separate atomicity problem. A future redesign could store one versioned document or use one IndexedDB transaction.

## Change one requirement independently

**Practice task:** Display an import summary before replacing local data.

Before implementation, write three acceptance criteria: an ordinary successful case, a rejected or cancelled case, and a case that preserves existing behavior. Identify the smallest file boundary that owns the rule. Keep the existing regression suite; add a test only when it observes a new promise. Do not reproduce the implementation line by line inside the assertion, because both copies can contain the same mistake.

After a first attempt, compare your design with this hint: Count validated events/applications/categories and show exportedAt. Do not mutate stores until the user chooses the replacement action.

## Debug a disagreement between layers

If the form and response disagree, inspect the request payload before editing the database code. If the response and database disagree, inspect the mapper, transaction and read query. If a test fails before an HTTP request is logged, inspect startup, environment variables and the test fixture. Missing dependencies, a busy port or an unavailable database are different from a failed business assertion. Preserve the first useful error and fix that cause before interpreting later cascading failures.

When a date looks wrong, distinguish a calendar label from an instant and check the serialization boundary. When an optional field will not clear, distinguish omission from an explicit empty/null value. When a list seems to lose a record, inspect filtering, sorting and pagination before assuming deletion. When history duplicates, compare desired-state commands with commands that represent a new event. These are diagnostic questions to apply to the actual fields above.

## Final independent checkpoint

Close this guide and give a five-minute walkthrough using only the application source and one test. Explain the user-visible problem, the input contract, the identity model, the write boundary, a failed operation and the remaining limitation. Then modify the worked fixture and predict the result without running it. Reopen the guide only after writing your answer.

A useful review note includes the exact command run, its result, and the boundary it covers. Keep browser interaction, simulated storage tests, real HTTP/database tests and compile checks distinct. The [verification page](VERIFICATION.md) records this delivery’s evidence. Exercises and proposed extensions in this course remain learner work; they are not counted as implemented features.
