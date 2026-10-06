# Tests, gaps and debugging

[Course index](README.md)

## Run the checks

```powershell
npm test                                # whole suite, once
npx vitest run src/lib/backup.test.ts   # just the backup tests
npm run test:watch                      # re-run on save while you work
npm run typecheck
```

Vitest is configured in [vite.config.ts](../vite.config.ts): `jsdom` environment, `globals: true`, setup file `src/test/setup.ts`, and a 30-second test timeout because full-page React renders under jsdom are slow on modest machines (the comment in the config says so). The setup file adds `@testing-library/jest-dom` matchers, stubs `window.matchMedia`, and runs `localStorage.clear()` after every test, so each test starts with empty stores.

## What is in the suite

Static count as of 2026-10-06 (counting `it(` / `test(` calls in the source; `it.each` rows counted separately):

| File | Tests | What it covers |
|---|---|---|
| `src/lib/backup.test.ts` | 12 | parse shape, nested validation, CSV export |
| `src/lib/recurrence.test.ts` | 11 | series expansion, `until`, exceptions, month-end skipping, multi-day buckets |
| `src/store/stores.test.ts` | 16 | store actions: exceptions and detaching occurrences, shifting events, category-delete fallback, stage history that never empties |
| `src/features/stats/analytics.test.ts` | 19 | streaks, per-day counts, funnel, time to first response, stale applications |
| `src/features/game/rules.test.ts` | 15 | XP, levels, achievements |
| `src/features/jobs/JobsPage.test.tsx` | 7 | board/table interaction through React Testing Library |
| `src/features/calendar/TimeGridView.test.ts` | 5 | lane packing for overlapping events |
| `src/App.test.tsx` | 5 calls, one an `it.each` over 4 pages | landing page, theme, view switching, a recurring series in the month grid, every page rendering with sample data |

That is 90 `it` calls and 93 executed cases across 8 files. Re-count yourself if the suite has changed: `npx vitest run` prints the totals.

## What the backup tests prove, and what they do not

They prove:

- a file produced by `buildBackup` from defaults and factory records is accepted;
- each of the listed malformations is rejected without throwing;
- the specific messages for non-JSON, wrong-version and missing-arrays cases.

They do **not** prove:

- **which check rejected each mutation** in the table-driven test (only `ok === false` is asserted). This hides a real problem: the `dayEndHour` mutation (`backup.test.ts:114`) modifies the shared `DEFAULT_SETTINGS` object, so the salary case and the following "nested nonobjects" test start from a backup whose settings are already invalid. They pass, but not because of what they test. See exercise 1;
- that **real** exported data round-trips. The fixture uses defaults and one factory record each; it never exercises `detachedFrom`, `jobId`, a recurrence, a salary, multiple history entries or non-default settings like `dailyGoal: 2.5`;
- anything about `handleImport`: no test renders `SettingsPage` and imports a file, so the "nothing is replaced on failure" promise is checked by reading the code, not by a test;
- atomicity of the three writes.

### Gaps the validator accepts today

Each of these was confirmed by running `validateBackupRecords` against a minimal valid backup (see [VERIFICATION.md](VERIFICATION.md)). Each returns `null`, meaning "valid":

| Input | Why it is accepted | Real impact today |
|---|---|---|
| event `categoryId: "missing"` | no reference check | renders with slot-1 colour and name "Uncategorised" (`colors.ts:9-16`) |
| event `jobId: "nope"` | no reference check | none visible; `removeEventsForJob` just never matches it |
| event `createdAt: "x 2026"` | `stamp` uses lenient `Date.parse` | none visible yet; a future "sort by created" would misbehave |
| `settings.stalePeriodDays: 1` | validator floor is 1, form floor is 3 | a quiet-period the UI could never set |
| `settings.evil: 1` (extra key) | no check for unknown keys | lands in the in-memory store via the spread, but `partialize: pickSettings` (`settings.ts:54`) drops it on persist |
| recurrence `byWeekday: [1, 1, 1]` | duplicates not checked | none; `includes` ignores repeats |
| recurrence `until` before the event start | no ordering check | the series produces no occurrences |
| salary `2.5` or `1e308` | only finite and ≥ 0 are checked | stored as given |

And one case the validator **rejects** that the app itself can produce: `settings.dailyGoal: 2.5`, reachable by typing a decimal into the daily-goal field (`SettingsPage.tsx:289`). That is a round-trip bug: the app exports a file it will not import.

None of these is a disaster. The point is that "the validator exists" and "the validator matches the domain rules" are different claims, and only tests can keep them aligned.

## Debugging an import that fails

1. **Get the message.** The toast shows `result.error`. If it is one of the shape messages ("not valid JSON", "version N", "missing its ..."), the problem is in `parseBackup` (`backup.ts:38-83`). Otherwise use the table in chapter 3 to find the `return` in `backupValidation.ts`.
2. **Reproduce in a test, not the browser.** Copy the failing file's JSON into a test as a string, or better, start from `validBackup()` and apply the one suspicious change. A test that fails reliably is faster than clicking through Settings.
3. **Bisect the data.** If the message is generic ("Invalid application record.") and the file is large, delete half the applications and re-run. Repeat until one record remains. Then delete fields from that record one at a time.
4. **Check the helper, not just the field.** If a value looks valid to you, run the helper's logic by hand in Node: `new Date('2026-02-29').toISOString()` is how you find out that 2026 is not a leap year.
5. **Fix, then pin.** Add a regression test that would have caught it, and assert the message, not just `ok === false`.

## Debugging an import that succeeds but looks wrong

The validator ran and approved the file, so look downstream:

- Open devtools → Application → Local Storage and read the three `questboard.*.v1` keys. That is the only durable truth in this app.
- If storage is right but the screen is wrong, the problem is in rendering (for events, start with `expandEvents` in `src/lib/recurrence.ts:66`).
- If storage is wrong, check the order of `replaceSettings` / `replaceCalendar` / `replaceJobs` (`SettingsPage.tsx:60-62`) and whether one of them transformed the data (`replaceCalendar` substitutes `DEFAULT_CATEGORIES` for an empty list, `calendar.ts:170`).

## Reading an assertion failure

"Expected true, received false" from the table-driven test tells you that one of six mutations was **accepted**, not which one. Vitest prints the line of the `expect`, which is inside the loop, so you cannot tell from the stack trace either. Either add a message (`expect(result.ok, name).toBe(false)`) or convert the loop to `it.each` so each mutation has its own test name. Exercise 1 does exactly this.
