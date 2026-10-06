# Solutions and reviewer notes

[Course index](README.md) · [Exercises](05-PRACTICE.md)

Attempt each exercise first. These are reference approaches, not the only correct answers, and none of them is applied to the repository.

## Exercise 1: named cases with expected messages

```ts
type B = ReturnType<typeof validBackup>

it.each<[string, (b: B) => void, string]>([
  ['an impossible date', (b) => { b.events[0].start = '2026-02-30T09:00' }, 'Invalid calendar event.'],
  ['a duplicate event id', (b) => { b.events.push({ ...b.events[0] }) }, 'Invalid or duplicate events IDs.'],
  ['a zero recurrence interval', (b) => {
    b.events[0].recurrence = { freq: 'daily', interval: 0, byWeekday: [], until: null }
  }, 'Invalid event recurrence.'],
  ['an empty history', (b) => { b.applications[0].history = [] }, 'Invalid application history.'],
  ['an empty day window', (b) => { b.settings.dayEndHour = b.settings.dayStartHour }, 'Invalid backup settings.'],
  ['inverted salary bounds', (b) => {
    b.applications[0].salaryMin = 200
    b.applications[0].salaryMax = 100
  }, 'Salary minimum exceeds maximum.'],
])('rejects %s', (_name, mutate, message) => {
  const backup = validBackup()
  mutate(backup)
  expect(parseBackup(JSON.stringify(backup))).toEqual({ ok: false, error: message })
})
```

**The surprise explained.** `buildBackup` spreads `input` into a new top-level object (`backup.ts:22-27`), but `settings` inside it is still the exported `DEFAULT_SETTINGS` object from `src/store/settings.ts:5`. The "empty day window" mutation sets `DEFAULT_SETTINGS.dayEndHour = 7`, permanently for the rest of the test file. Every later `validBackup()` therefore has invalid settings, so:

- the salary case is rejected by the settings check, never reaching the salary check;
- the whole "rejects nested nonobjects" test (`backup.test.ts:126-137`) runs on an already-invalid fixture, so all four of its cases would pass even if the validator ignored them.

Fix it at the source, in `validBackup()`:

```ts
const validBackup = () =>
  buildBackup({
    settings: { ...DEFAULT_SETTINGS },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    events: [makeEvent()],
    applications: [makeApplication()],
  })
```

Copying the categories too costs nothing and prevents the same bug the first time someone writes `b.categories[0].slot = 9`. This is the classic shape of a test that passes for the wrong reason: a shared mutable fixture makes the result depend on test order. Asserting the exact message (as above) is what exposes it.

**Review criteria:** one case per behaviour, the message asserted exactly, failures identifiable by name, no shared state between cases.

## Exercise 2: characterization tests

```ts
describe('validation gaps (current behaviour)', () => {
  it('accepts an unknown categoryId (no reference check yet)', () => {
    const backup = buildBackup({
      settings: { ...DEFAULT_SETTINGS },
      categories: DEFAULT_CATEGORIES,
      events: [makeEvent({ categoryId: 'does-not-exist' })],
      applications: [makeApplication()],
    })
    expect(parseBackup(JSON.stringify(backup)).ok).toBe(true)
  })

  it('accepts a non-ISO createdAt because stamp uses Date.parse', () => {
    const backup = buildBackup({
      settings: { ...DEFAULT_SETTINGS },
      categories: DEFAULT_CATEGORIES,
      events: [makeEvent({ createdAt: 'x 2026' })],
      applications: [makeApplication()],
    })
    expect(parseBackup(JSON.stringify(backup)).ok).toBe(true)
  })
})
```

**Review criteria:** the test name says it documents a gap, so nobody mistakes it for a requirement.

## Exercise 3: round-trip fix

The minimal producer-side fix:

```tsx
// SettingsPage.tsx, daily goal
onChange={(e) => update('dailyGoal', Math.max(1, Math.round(Number(e.target.value)) || 1))}
// quiet period
onChange={(e) => update('stalePeriodDays', Math.max(3, Math.round(Number(e.target.value)) || 14))}
```

Adding `step={1}` to both inputs helps the browser's spinner, but does not stop typed decimals, so the rounding is still needed.

On the floors: making the validator's `stalePeriodDays` floor 3 would reject old files with 1 or 2 that some earlier build might have written. There is no evidence any build did (the form has always clamped to 3 in this repository), so either choice is defensible; what matters is writing the reason down.

**Review criteria:** the fix is at the producer, the domain rule ("a count is a whole number") is stated, and there is a test that would catch the round-trip failing again. The strongest version of that test is a **property**: for any settings the form can produce, `parseBackup(JSON.stringify(buildBackup(...))).ok` is true.

## Exercise 4: categoryId policy

Reject policy, inside `validateBackupRecords` before the events loop:

```ts
const categoryIds = new Set(categories.map((c: { id: string }) => c.id))
// inside the events loop, after the existing event checks
if (!categoryIds.has(e.categoryId)) return 'Event refers to a category that is not in this backup.'
```

Remap policy, as a separate pure step that `parseBackup` calls after validation:

```ts
function remapCategories(b: Backup): Backup {
  const ids = new Set(b.categories.map((c) => c.id))
  const fallback = b.categories[0].id
  return {
    ...b,
    events: b.events.map((e) => (ids.has(e.categoryId) ? e : { ...e, categoryId: fallback })),
  }
}
```

`b.categories[0]` is safe because `parseBackup` already rejected an empty list (`backup.ts:72-80`).

**Review criteria:** the policy is written down; reject happens before any store write (it does, because `parseBackup` runs before `handleImport` touches a store); remap never mutates its input. A reviewer would also ask: "Should `jobId` get the same treatment?" Today a dangling `jobId` is harmless, so leaving it is fine, but say so in the PR.

## Exercise 5: strict timestamps

```ts
const stamp = (v: unknown) =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(v) &&
  Number.isFinite(Date.parse(v))
```

The regex fixes the format; `Date.parse` still rejects things like month 13. It does not catch `2026-02-30T00:00:00Z` (V8 rolls it into March). If that matters, reuse the `date` helper on `v.slice(0, 10)`, exactly as `local` does on line 20.

**Review criteria:** everything the app writes (`toISOString()`) is still accepted; the decision about milliseconds is tested in both directions.

## Exercise 6: field paths

The shape of a good solution:

```ts
for (const [i, e] of events.entries()) {
  const at = (field: string) => `events[${i}].${field}`
  if (!nonempty(e.title)) return `${at('title')}: required`
  if (!local(e.start)) return `${at('start')}: not a valid local date-time`
  if (!local(e.end)) return `${at('end')}: not a valid local date-time`
  if (e.end <= e.start) return `${at('end')}: must be after start`
  // ...
}
```

**Review criteria:** the path is enough to find the record in a large file; no field *values* appear in messages (a reviewer should check this with a test, as the exercise asks); the order of checks still guarantees that `e.end <= e.start` only runs after both have been proved to be well-formed strings.

## Exercise 7: confirm before replacing

```tsx
const [pending, setPending] = useState<Backup | null>(null)

const handleImport = async (file: File) => {
  const result = parseBackup(await file.text())
  if (!result.ok) {
    toast({ title: 'Import failed', body: result.error, ttl: 8000 })
    return
  }
  setPending(result.backup)
}

const applyPending = () => {
  if (!pending) return
  replaceSettings({ ...DEFAULT_SETTINGS, ...pending.settings })
  replaceCalendar({ events: pending.events, categories: pending.categories })
  replaceJobs(pending.applications)
  toast({ title: 'Backup restored', body: `${pending.applications.length} applications and ${pending.events.length} calendar entries.` })
  setPending(null)
}

// in the JSX, next to the other dialogs
<ConfirmDialog
  open={pending !== null}
  title="Replace your data with this backup?"
  body={pending ? `${pending.events.length} calendar entries, ${pending.applications.length} applications and ${pending.categories.length} categories, exported ${pending.exportedAt}.` : ''}
  confirmLabel="Replace my data"
  onCancel={() => setPending(null)}
  onConfirm={applyPending}
/>
```

These props match `ConfirmDialog`'s signature (`src/components/ui/ConfirmDialog.tsx:4-18`); note `body` must be a plain string. You will also need `import type { Backup } from '@/lib/backup'`.

**Review criteria:** no store is touched before confirm; cancel leaves storage byte-identical; the summary is computed from the validated backup, not the raw file.

## Exercise 8: what to look for

There is no single expected answer; the deliverable is an accurate description. A good test:

- spies on `Storage.prototype.setItem`, lets call 1 through, throws on call 2, and restores the spy afterwards;
- calls `replaceSettings`, `replaceCalendar`, `replaceJobs` in order, wrapped so the test can see whether and where an exception escapes;
- asserts what is in each store's `getState()` **and** what `localStorage.getItem('questboard.*.v1')` returns.

Reviewers should push back on any test that asserts "all or nothing", because nothing in the current code provides that guarantee.

## Exercise 9: what a strong design note contains

- The current guarantee, stated precisely: "a malformed file changes nothing; a valid file is written as three independent keys."
- The target: "after an import, either all three stores reflect the file, or none do, including across a reload."
- Option A, one combined key: simple and synchronous, but every small edit (renaming a category) rewrites everything, and the three stores would need a shared persistence layer instead of three `persist` wrappers.
- Option B, IndexedDB transaction: real atomicity and more space, but asynchronous; the UI must wait for `transaction.oncomplete` before showing "restored", and all existing reads change.
- Migration: on first load, read the three old keys, write the new format, and only then delete the old keys (so a crash during migration loses nothing).

## Things a senior reviewer would flag in the current code

These are verified observations, not changes made by this course.

1. **Shared mutable fixture.** `validBackup()` passes `DEFAULT_SETTINGS` by reference, and the table-driven test mutates `b.settings.dayEndHour` (`backup.test.ts:114`). That mutates the exported constant for the rest of the file, so the salary case and the whole "nested nonobjects" test pass for the wrong reason (see exercise 1). Confirmed by replaying the loop against `validateBackupRecords`: after the settings mutation, a fresh `validBackup()` returns `Invalid backup settings.`.
2. **Misleading message.** `events: [null]` is reported as `Invalid or duplicate events IDs.` because `unique` (`backupValidation.ts:22-24`) does the object check. Correct rejection, wrong explanation.
3. **Producer and validator disagree.** The settings form can store `dailyGoal: 2.5` (`SettingsPage.tsx:289`), which the validator rejects (`backupValidation.ts:35`).
4. **Comment drift.** `types.ts:25` says an unknown `categoryId` "falls back to the first category"; the code (`colors.ts:9-16`) falls back to colour slot 1 and the name "Uncategorised".
5. **Fire-and-forget async handler.** `void handleImport(file)` (`SettingsPage.tsx:352`) means any exception thrown after `await file.text()` becomes an unhandled promise rejection with no toast.
6. **Destructive action without confirmation.** Import replaces everything immediately, while the less destructive "Load sample data" asks first.

## Review questions

**Why validate a file this same app exported?** Files are edited by hand, truncated by downloads, produced by older builds, or (exercise 3) produced by this build with a bug. The validator is the only place that sees all of them.

**Why does the parser return a result instead of throwing?** The caller must handle both branches to get at the data; with `throw`, forgetting the `try` compiles fine and fails at runtime.

**What does the test suite not prove?** That `handleImport` replaces nothing on failure (no component test covers it), that real exported data round-trips, and anything about partial writes. Name these specifically in a PR rather than writing "not production ready".
