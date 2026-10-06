# Trace lab: predict, run, compare

[Course index](README.md) · [Worked change](03-WORKED-CHANGE.md) · [Tests](04-TESTING-AND-DEBUGGING.md)

This lab is done in the browser with devtools open, then repeated in a test. You need: the app running (`npm run dev`), sample data loaded, and one exported backup file. Make two copies of that file, `good.json` and `bad.json`.

## Step 1: record the starting state

Open devtools → Application → Local Storage → your dev origin. Copy the values of the three keys into a scratch file:

- `questboard.settings.v1`
- `questboard.calendar.v1`
- `questboard.jobs.v1`

Each value is JSON shaped like `{"state": {...}, "version": 1}`, which is the format Zustand's `persist` middleware writes. Note how many events and applications there are. This is your **authoritative** before-state; the screen is only a rendering of it.

## Step 2: set breakpoints on the real path

In the Sources panel, open the files Vite serves and set breakpoints at:

| Where | Why |
|---|---|
| `SettingsPage.tsx:54` (`parseBackup(await file.text())`) | the moment the untrusted text enters |
| `backup.ts:85` (`validateBackupRecords(candidate)`) | the shape layer has passed |
| `backupValidation.ts:136` (`return null`) | every record has passed |
| `SettingsPage.tsx:60` (`replaceSettings(...)`) | the first write |
| `SettingsPage.tsx:62` (`replaceJobs(...)`) | the last write |

## Step 3: trace a rejected import

Edit `bad.json`: change the `start` of the first event to `2026-02-30T09:00`. Before importing, write down:

1. Which breakpoints will be hit?
2. Which `return` in `backupValidation.ts` produces the message, and what does it say?
3. Will any of the three `localStorage` values change?

Import `bad.json`. Step through. Expected: you stop at `SettingsPage.tsx:54` and `backup.ts:85`, never at `backupValidation.ts:136` or `SettingsPage.tsx:60`. Step into `validateBackupRecords` and watch the events loop: `local(e.start)` is false because `new Date('2026-02-30').toISOString()` gives `2026-03-02...`, so the function returns `Invalid calendar event.` from line 73. The toast shows that message. Compare the three storage values with step 1: identical.

Now try three more edits to `bad.json`, one at a time, predicting first:

| Edit | Breakpoints hit | Message | Line |
|---|---|---|---|
| `"version": 2` | | | |
| first application `"salaryMin": 90000, "salaryMax": 80000` | | | |
| first event `"categoryId": "nope"` | | | |

(Answers: version → only the first breakpoint, `That backup is version 2, which this build cannot read.` from `backup.ts:58-61`; salary → first two, `Salary minimum exceeds maximum.` from `backupValidation.ts:124`; categoryId → **all five**, and the import succeeds, because references are not checked.)

## Step 4: trace a successful import

Import `good.json` unchanged. You will hit every breakpoint. At `SettingsPage.tsx:60`, pause and look at Local Storage: nothing has changed yet. Step over line 60 and look again: `questboard.settings.v1` has been rewritten (Zustand's `persist` writes synchronously on every `set` when backed by `localStorage`). Step over 61, then 62, watching each key update in turn.

This is the clearest way to *see* chapter 2's point about atomicity: between your steps, the app is in a state where settings come from the file but jobs are still the old ones. With a debugger you control the gap; in real life a storage error inside that gap would freeze it there (exercise 8).

## Step 5: the same trace as a test

Browser traces are good for understanding and bad for regression. Turn step 3 into a test in `src/lib/backup.test.ts`:

```ts
it('rejects an impossible calendar date with the event message', () => {
  const backup = buildBackup({
    settings: { ...DEFAULT_SETTINGS },
    categories: DEFAULT_CATEGORIES,
    events: [makeEvent({ start: '2026-02-30T09:00' })],
    applications: [makeApplication()],
  })
  expect(parseBackup(JSON.stringify(backup))).toEqual({
    ok: false,
    error: 'Invalid calendar event.',
  })
})
```

Note `{ ...DEFAULT_SETTINGS }`: a copy, so this test cannot be affected by, or affect, the shared-object mutation described in exercise 1.

Run `npx vitest run src/lib/backup.test.ts -t "impossible calendar date"`. It should pass. Then change the date to `2026-02-28T09:00` and confirm it fails with `ok: true` in the diff, which proves the test is sensitive to the thing it names.

## Step 6: disagreement between layers

When the screen, the toast and storage disagree, decide which layer is wrong before changing code:

- **Toast says "restored" but the calendar looks unchanged.** The toast counts come from the parsed file (`SettingsPage.tsx:63-66`), not the stores. Read `questboard.calendar.v1`. If storage has the new events, the problem is in rendering: hidden categories (`CalendarPage.tsx:97` filters them out), or the view's date range.
- **Storage changed for settings but not jobs.** Something threw between `SettingsPage.tsx:60` and `:62`. Look in the console for an unhandled rejection: `handleImport` is called with `void` (line 352), so its errors produce no toast.
- **An event shows up with the wrong colour and "Uncategorised".** Its `categoryId` is not in `categories`. The import accepted it (no reference check); `colors.ts:9-16` is doing its fallback.
- **A date is a day off.** Check which representation you are looking at: a `DateKey`/`LocalDateTime` string (no zone) or a `Date` object (an instant, displayed in your local zone). `parseLocal` in `src/lib/date.ts:28` is where strings become `Date`s.

## Final checkpoint

Close this guide. Using only the source and one test, explain in five minutes: the untrusted input, the two validation layers, the first write, why a rejected file changes nothing, why an accepted file is not atomic, and one gap in the validator. Then pick an edit you have not tried, predict its message and line, and only then run it.
