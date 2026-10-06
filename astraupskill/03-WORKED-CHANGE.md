# The worked change: `parseBackup` and `validateBackupRecords`

[Course index](README.md)

## Before and after

**Before:** import checked the `app` marker, the version, and that `events`, `applications`, `categories` and `settings` existed. Anything inside those arrays was trusted.

**After:** `parseBackup` keeps those shape checks and then calls `validateBackupRecords`, which checks every setting, category, event, recurrence rule, detached-occurrence link, application, salary pair and history entry, plus ID uniqueness per collection. The version check accepts exactly `BACKUP_VERSION` and nothing else, and a test pins the lower bound (`version: 0` is rejected).

## Layer 1: `parseBackup` (shape)

```typescript
// src/lib/backup.ts:38-88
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
  // lines 63-83: events/applications must be arrays, categories a non-empty
  // array, settings a non-null object
  const problem = validateBackupRecords(candidate)
  if (problem) return { ok: false, error: problem }
  return { ok: true, backup: candidate as Backup }
}
```

Three design choices to notice:

1. **It returns, it never throws.** The result is a discriminated union, `{ ok: true; backup } | { ok: false; error }` (`backup.ts:30-31`). The caller must check `result.ok` before TypeScript lets it read `result.backup`. Compare that with a `throw`, which the caller can forget to catch.
2. **Order of checks is order of messages.** A file that is from another app *and* the wrong version reports only "not produced by this app". Each check assumes the previous ones passed.
3. **`typeof data !== 'object'` lets arrays through.** `JSON.parse('[]')` is an object, so it passes line 46, then fails the `app` check at line 51 with "not produced by this app". Correct outcome, slightly misleading message.

## Layer 2: `validateBackupRecords` (records)

The function in [src/lib/backupValidation.ts](../src/lib/backupValidation.ts) is one long sequence of early returns. Use this table as a map; each row is one `return` you can trigger.

| Lines | Checks | Message on failure |
|---|---|---|
| 25 | top level is a plain object | `Invalid backup object.` |
| 27-42 | theme/view/week-start enums, `dayStartHour` 0-23, `dayEndHour` 1-24 and greater than start, `dailyGoal` and `stalePeriodDays` integers ≥ 1, `displayName` text, three booleans | `Invalid backup settings.` |
| 43 | `exportedAt` parses as a date | `Invalid export timestamp.` |
| 44-50 | each collection is an array of ≤ 100,000 objects with unique non-empty `id`s | `Invalid or duplicate <name> IDs.` |
| 51-57 | category `name` non-empty, `slot` 1-8, `hidden` boolean | `Invalid calendar category.` |
| 59-73 | event title, text fields, `allDay`, `start`/`end` as local times with `end > start`, timestamps, `exceptions` all real dates | `Invalid calendar event.` |
| 74-85 | if `recurrence` is not null: known `freq`, `interval` 1-1000, `byWeekday` integers 0-6, `until` null or a real date | `Invalid event recurrence.` |
| 86-92 | if present, `detachedFrom` has a non-empty `seriesId` and a real `date` | `Invalid detached event.` |
| 93-94 | if present, `jobId` is text | `Invalid linked application.` |
| 97-112 | application `company`/`role` non-empty, `stage` in `JOB_STAGES`, `appliedDate` real, `workMode` enum, timestamps, `starred`, five text fields, `tags` array of text | `Invalid application record.` |
| 113-118 | each salary is `null` or a finite number ≥ 0 | `Invalid salary.` |
| 119-124 | `salaryMin ≤ salaryMax` when both set | `Salary minimum exceeds maximum.` |
| 125-134 | `history` is a non-empty array with unique ids, known stages, real dates, text notes | `Invalid application history.` |
| 136 | everything passed | returns `null` |

Two things the table makes visible:

- **The first failure wins.** The function returns one message, without saying which record. A user with 400 applications learns that one of them is invalid, not which one. Exercise 6 fixes that.
- **One message can have several causes.** `events: [null]` produces `Invalid or duplicate events IDs.` because `unique` (line 23) rejects non-object rows before any event-level check runs. The rejection is correct; the message describes the wrong problem.

## Layer 3: the caller

```typescript
// src/features/settings/SettingsPage.tsx:53-67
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
```

The `{ ...DEFAULT_SETTINGS, ...backup.settings }` merge looks like it fills in missing settings, but the validator already rejects a file with any setting missing, so the defaults are always overwritten. It is harmless defense in depth (and `settings.ts:47` merges with defaults a second time). There is also no confirmation step: a valid file replaces all your data the moment you pick it, unlike **Load sample data**, which goes through a `ConfirmDialog` (`SettingsPage.tsx:393-400`). Exercise 7 adds one.

## Predict, then run

For each input, write the toast text and whether `localStorage` changes, then try it in the app with an exported file.

| Edit to a freshly exported backup | Your prediction | Answer (check after) |
|---|---|---|
| none | | `Backup restored`, stores replaced with identical data |
| `"version": 0` | | `That backup is version 0, which this build cannot read.`; nothing changes |
| delete the `categories` key | | `The backup is missing its calendar categories.` |
| first event `"start": "2026-02-30T09:00"` | | `Invalid calendar event.` |
| first event `"recurrence": {"freq":"daily","interval":0,"byWeekday":[],"until":null}` | | `Invalid event recurrence.` |
| copy the first event so it appears twice | | `Invalid or duplicate events IDs.` |
| first application `"history": []` | | `Invalid application history.` |
| first event `"categoryId": "does-not-exist"` | | `Backup restored`: the validator does not check references |
| `"settings": {..., "dailyGoal": 2.5}` | | `Invalid backup settings.` |

The answers in the right-hand column were confirmed by running `validateBackupRecords` against a minimal valid backup (see [VERIFICATION.md](VERIFICATION.md)). If your browser disagrees, find out why before moving on.

## The regression tests

The tests live in [src/lib/backup.test.ts](../src/lib/backup.test.ts). Rather than copy them here, read them with these notes:

- **`validBackup()` (lines 7-13)** builds a backup through the real `buildBackup` using `DEFAULT_SETTINGS`, `DEFAULT_CATEGORIES` and the factories. Every negative test starts from a valid file and changes one thing, so a failure can only be caused by that change.
- **`describe('parseBackup')` (lines 15-68)** covers the shape layer: accepted round trip, non-JSON, wrong app, version 0, version 99, missing applications, empty categories.
- **The table-driven test (lines 94-125)** loops over six mutation functions and expects `ok` to be `false` for each. It is compact, but it only asserts `false`. If a mutation were rejected for an unrelated reason, the test would still pass, and one of them is: the `dayEndHour` mutation (line 114) writes through to the shared `DEFAULT_SETTINGS` object, so the salary case that follows is rejected by the settings check. Exercise 1 walks you into this and out again.
- **The "nested nonobjects" test (lines 126-137)** spreads overrides onto a backup: `events: [null]`, an application that is only `{ id: 'broken' }`, `settings: []`, `version: -1`. It does prove the validator does not throw on garbage (a `TypeError` from reading `.title` of `null` would fail the test). Because it runs after the mutation above, though, its starting backup already has invalid settings, so it does not prove that each override is what caused the rejection.
- **`applicationsToCsv` tests (lines 70-91)** are about export, not import, but show the same "construct an awkward input, assert the exact output" style.

## Explain it back

Give a five-minute walkthrough without reading the code aloud: the original problem, the two layers of checks, why the second cast at `backup.ts:87` is safe, the most revealing test, and one gap (choose from `stamp` leniency, unchecked references, or the `dailyGoal` round-trip bug).
