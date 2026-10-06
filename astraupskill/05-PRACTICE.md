# Exercises, easy to hard

[Course index](README.md) · [Solutions](06-SOLUTIONS-AND-REVIEW.md)

Work on a branch. Every **Check** below was confirmed against the code as it is in this repository: the "passes today" checks are true now, and the "after your change" checks describe what a correct solution produces. Run tests with `npx vitest run src/lib/backup.test.ts` unless an exercise says otherwise.

## Exercise 0: read before you write (warm-up, no code)

**Goal:** predict nine import results from the source alone.

Fill in the "Your prediction" column of the table in chapter 3 using only `backup.ts` and `backupValidation.ts`. For each row write the exact message and the line number of the `return` that produces it.

**Check:** compare with the answer column. Any miss means you misread one helper; reread it in chapter 2 before continuing.

## Exercise 1: make the table-driven test say what failed (easy)

**Goal:** the test at `src/lib/backup.test.ts:94-125` asserts only `ok === false`. Rewrite it so that each mutation has a name and an expected error message, and a failure tells you which case broke.

**Hints:**
- `it.each([[name, mutate, message], ...])('rejects %s', (name, mutate, message) => ...)` gives each case its own line in the output.
- Use `expect(result).toEqual({ ok: false, error: message })` so the assertion checks both fields.
- Keep `validBackup()` as the starting point; each case changes exactly one thing.

**Check, part 1 (a surprise):** if you keep the cases in the original order and leave `validBackup()` unchanged, the salary case **fails**: it receives `Invalid backup settings.` instead of `Salary minimum exceeds maximum.`. Before reading on, find out why. (Hint: what object does `b.settings` point to, and who else uses it?) This means the original test's salary case has been passing for the wrong reason.

**Check, part 2:** after you fix the cause, all six cases pass with these messages: start `2026-02-30T09:00` → `Invalid calendar event.`; duplicated event → `Invalid or duplicate events IDs.`; `interval: 0` → `Invalid event recurrence.`; empty history → `Invalid application history.`; `dayEndHour = dayStartHour` → `Invalid backup settings.`; salary 200/100 → `Salary minimum exceeds maximum.`. Then temporarily delete the salary-ordering block (`backupValidation.ts:119-124`) and confirm that exactly the salary case fails, by name. Restore the block.

## Exercise 2: pin the gaps with characterization tests (easy)

**Goal:** a characterization test records what code does today, even if that behaviour is questionable, so that changing it later is a deliberate decision. Write two tests in a new `describe('validation gaps (current behaviour)')` block.

1. An event whose `categoryId` is `'does-not-exist'` is **accepted**.
2. An event whose `createdAt` is `'x 2026'` is **accepted**.

**Hints:** do exercise 1 first; until the shared-fixture problem it uncovers is fixed, any test placed after the table-driven test inherits broken settings and these "accepted" tests will fail for an unrelated reason. Use `makeEvent({ categoryId: 'does-not-exist' })` and `makeEvent({ createdAt: 'x 2026' })` inside `buildBackup`, with `settings: { ...DEFAULT_SETTINGS }`. Name each test so a future reader knows it documents a gap ("accepts an unknown categoryId (no reference check yet)").

**Check:** both tests pass today. Exercises 4 and 5 will make them fail, which is the point: you will update them on purpose.

## Exercise 3: fix the export-import round trip (medium)

**Goal:** the app can export a backup it refuses to import. Prove it, then fix it.

1. In the running app, go to Settings, type `2.5` into **Daily application goal**, export a backup, and import that same file. Note the toast.
2. Write a test: `buildBackup` with `{ ...DEFAULT_SETTINGS, dailyGoal: 2.5 }` and confirm `parseBackup` rejects it with `Invalid backup settings.`. This test documents the bug's second half.
3. Decide where the fix belongs. The validator's rule (whole numbers, `backupValidation.ts:35`) matches the domain: "applications per day" is a count. So fix the producer: make the input handlers at `SettingsPage.tsx:289` and `:303` store whole numbers.
4. While you are there, reconcile the floors: the form clamps `stalePeriodDays` to at least 3, the validator to at least 1 (`backupValidation.ts:36`). Pick one and write down why.

**Check:** after your change, step 1 ends with `Backup restored`. Typing `2.5` leaves a whole number in the field (and in `questboard.settings.v1` in devtools). The full suite still passes.

## Exercise 4: decide and enforce a reference policy for `categoryId` (medium)

**Goal:** an event can reference a category that is not in the file. Choose a policy and implement it.

- **Reject:** the file is the source of truth; a dangling reference means it is corrupt.
- **Remap:** point dangling events at the first category, matching what `deleteCategory` does in `calendar.ts:149-159`.

Write the policy and one sentence of reasoning before coding. Note the views already tolerate unknown ids (`colors.ts:9-16`), so this is about data integrity, not crash prevention.

**Hints:** build `new Set(categories.map(c => c.id))` once, before the events loop. For remap, the validator is the wrong place (it returns a message, it does not transform); do it in a separate pure function that `parseBackup` calls after validation, and never mutate the caller's object.

**Check (reject):** a backup whose only event has `categoryId: 'missing'` is rejected; the same backup with `categoryId: 'cat_personal'` is accepted. The first characterization test from exercise 2 now fails; update it to expect rejection.

**Check (remap):** the same input is accepted and `result.backup.events[0].categoryId === 'cat_personal'` (the first entry of `DEFAULT_CATEGORIES`); the JSON string you passed in is unchanged.

## Exercise 5: tighten `stamp` (medium)

**Goal:** `stamp` (`backupValidation.ts:21`) accepts anything `Date.parse` accepts. Restrict it to the format this app actually writes.

**Hints:** every timestamp the app writes comes from `new Date().toISOString()` (`calendar.ts:46`, `jobs.ts:26`, `backup.ts:25`, `demo.ts:139,150`). The factories use `'2026-07-01T00:00:00.000Z'`. Should `'2026-07-01T00:00:00Z'` (no milliseconds) also be allowed? Files written by other tools might omit them; decide and test both.

**Check:** `createdAt: 'x 2026'` and `createdAt: '1'` are rejected with `Invalid calendar event.`; the "accepts a backup this app produced" test still passes; in the running app, **Load sample data** → **Export backup** → **Import backup** of that file still ends with `Backup restored`. Update the second characterization test from exercise 2.

## Exercise 6: say which record is wrong (medium-hard)

**Goal:** replace "Invalid calendar event." with something like `events[2].start: not a valid local date-time`.

**Hints:**
- Iterate with `for (const [i, e] of events.entries())`.
- You will have to split compound `if` conditions so you know which clause failed. Consider a tiny helper `fail(path, reason)` that returns the string.
- Do not include the field's value in the message. Notes can contain personal information, and messages end up in toasts and possibly logs.
- The tests from exercise 1 will now fail: update their expected messages.

**Check:** a backup whose third event has `start: '2026-02-30T09:00'` is rejected with a message containing `events[2].start`; a valid backup still parses; no message contains the text of a `notes` field (test this with an invalid event whose notes are `'SECRET'`).

## Exercise 7: confirm before replacing (hard)

**Goal:** a valid file currently replaces all data the instant it is picked. Show a summary and require confirmation, the way **Load sample data** already does (`SettingsPage.tsx:393-400`).

**Hints:**
- `handleImport` should parse, then store the parsed `Backup` in state (`useState<Backup | null>`), not replace anything.
- Reuse `ConfirmDialog` (`src/components/ui/ConfirmDialog.tsx`). Its body can show counts of events, applications and categories, plus `exportedAt`.
- The replacement code moves into `onConfirm`. Cancel clears the pending backup.

**Check:** in the running app, import a valid file and press **Cancel**: the three `questboard.*.v1` values in devtools → Local Storage are byte-for-byte unchanged. Import again and confirm: data is replaced and the toast appears. An invalid file still shows the error toast and never opens the dialog.

## Exercise 8: observe the non-atomic write (hard, investigation)

**Goal:** find out, by experiment, what happens if the second of the three writes fails. Do not fix anything yet.

**Hints:**
- In a test, `vi.spyOn(Storage.prototype, 'setItem')` lets you count calls and throw on a chosen one. Restore it with `mockRestore()` in a `finally` or `afterEach`.
- Call the three store actions in the same order `handleImport` does (`SettingsPage.tsx:60-62`) rather than rendering the page.
- Record two things separately after the failure: what the **in-memory** stores contain (`useJobs.getState()`), and what `localStorage` contains. They may differ. Find out whether the exception propagates out of the store action, and what that means for `handleImport`, which is called with `void` (`SettingsPage.tsx:352`).

**Check:** your test passes and its assertions describe the observed state for all three stores, in memory and in storage. Write three sentences in your log: which data survived, what the user would see before and after a reload, and whether any error is shown to them.

## Exercise 9: design a single write boundary (stretch, design only)

**Goal:** propose how import could become all-or-nothing. Write a one-page design note; code is optional.

Cover: the current guarantee (from exercise 8), the target guarantee, at least two options (one combined `localStorage` value with its own version, or an IndexedDB transaction), how existing users' three keys migrate, and what new failure modes each option introduces (for example: a single large value hits the quota sooner; IndexedDB is asynchronous, so the UI must not show "restored" until the transaction completes).

**Check:** a reviewer can answer "what happens if the browser crashes halfway through an import?" from your note alone, for both the current code and your proposal.

## Completion rubric

Score each 0 (cannot explain), 1 (with help) or 2 (independently): the import trace, the helper predicates, the test design in exercise 1, a gap you found and pinned, the round-trip fix, and the atomicity explanation. Aim for 2 on the first five before attempting exercise 9.
