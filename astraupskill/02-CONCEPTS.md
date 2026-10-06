# Concepts, explained through this code

[Course index](README.md)

## 1. A type assertion is a promise, not a check

`parseBackup` contains two casts: `const candidate = data as Partial<Backup>` (`src/lib/backup.ts:50`) and `return { ok: true, backup: candidate as Backup }` (line 87). Neither generates any JavaScript. TypeScript types are erased at compile time, so at runtime `candidate` is whatever `JSON.parse` produced. The compiler trusts the cast; the file is untrusted.

That is why the second cast is only safe because `validateBackupRecords(candidate)` ran first (line 85). The validator is the runtime version of the `Backup` type: the checks you would have liked the compiler to do on data it never sees.

Notice the parameter type: `validateBackupRecords(value: unknown)` (`backupValidation.ts:4`). Taking `unknown` instead of `Backup` forces the function to prove each property's shape before using it. Inside, the helpers are written as **type guards** (`(v: unknown): v is string => ...`), so a passing check also narrows the type for the code that follows.

## 2. Small predicates, one per data shape

The validator defines its vocabulary once (`backupValidation.ts:5-24`) and then uses it everywhere:

| Helper | Accepts | Used for |
|---|---|---|
| `object` | non-null, non-array objects | every record and nested object |
| `text` | strings up to 100,000 chars | free-text fields (`notes`, `url`, ...) |
| `nonempty` | `text` with non-whitespace content | `id`, `title`, `company`, `role`, category `name` |
| `integer(v, min, max)` | whole numbers in a range | settings hours, category `slot`, recurrence `interval` |
| `date` | a real calendar `YYYY-MM-DD` | `DateKey` fields |
| `local` | `YYYY-MM-DDTHH:mm` with a real date and 00:00-23:59 time | event `start`/`end` |
| `stamp` | any string `Date.parse` accepts | `createdAt`, `updatedAt`, `exportedAt` |
| `unique` | every row is an object with a non-empty id, and no id repeats | each top-level collection, each application's history |

The length cap in `text` and the `rows.length > 100000` cap (line 49) are cheap protection against a giant file freezing the tab, not business rules.

### Why `date` needs a round trip

A regex alone accepts `2026-02-30`. So does `Date.parse`, which is more lenient than people expect. Run this in Node:

```text
> new Date('2026-02-30').toISOString()
'2026-03-02T00:00:00.000Z'
```

V8 rolls the impossible day forward into March instead of failing. The validator catches this with its third clause (`backupValidation.ts:16`): it formats the parsed date back to `YYYY-MM-DD` and requires the result to equal the input. `2026-03-02` is not `2026-02-30`, so the value is rejected. Date-only ISO strings are parsed as UTC and `toISOString()` prints UTC, so this round trip gives the same answer in every time zone.

### Why `stamp` is weaker than it looks

`stamp` is only `text(v) && Number.isFinite(Date.parse(v))` (line 21). `Date.parse` accepts many non-ISO strings. In Node 22, `Date.parse('1')` returns a timestamp in 2001 and `Date.parse('x 2026')` returns one in January 2026. Both pass `stamp`, so an event with `createdAt: "x 2026"` imports successfully. Nothing in the app sorts by `createdAt` today, which is why this gap has no visible symptom yet. Exercise 5 tightens it.

### Comparing local times as strings

`e.end <= e.start` (line 67) compares two strings, not two dates. That is correct here only because `local` has already proved both are exactly `YYYY-MM-DDTHH:mm`: fixed-width, zero-padded, most significant unit first, so lexicographic order equals chronological order. It also avoids converting a wall-clock appointment into a UTC instant, which would make "09:00" mean different moments in different time zones. If the format ever allowed seconds or offsets, this comparison would quietly become wrong.

## 3. Absent, null and empty are three different things

Look at how the validator handles optional data:

- `recurrence` is checked only `if (e.recurrence !== null)` (line 74). The type says it is always present, so `undefined` is *not* allowed through: `object(undefined)` is false and the event is rejected.
- `detachedFrom` and `jobId` are checked only `!== undefined` (lines 87, 93), matching `detachedFrom?` and `jobId?` in `types.ts`.
- `salaryMin`/`salaryMax` may be `null`, but if present must be finite and non-negative (lines 113-118).
- `exceptions` and `tags` must be arrays, but may be empty. `history` must be a **non-empty** array (line 127).

When you add a field to a type, decide which of the three it is, and make the validator say the same thing.

## 4. Identity: uniqueness has a scope

`unique` (lines 22-24) proves IDs are distinct **within one array**. It is applied to `categories`, `events`, `applications` (lines 44-50) and to each application's `history` (line 128). It does not check:

- uniqueness across collections (an event and an application may share an id; harmless here, since they are never looked up together);
- history ids across different applications;
- **references**: an event's `categoryId` need not match a category, and `jobId` need not match an application.

The missing `categoryId` check does not crash anything because the views already tolerate it: `categoryColor` falls back to palette slot 1 and `categoryName` returns `'Uncategorised'` (`src/features/calendar/colors.ts:9-16`). (The comment on `categoryId` in `types.ts:25` says it "falls back to the first category", which is not quite what the code does; a small piece of drift worth noticing.) A dangling `jobId` is also harmless today: `removeEventsForJob` simply finds nothing to remove. Whether to reject such files is a product decision; exercise 4 makes you take it.

## 5. Validation versus normalization

Validation rejects what the operation cannot accept. Normalization converts acceptable input into the stored shape. This codebase does both, in different places:

- The import path only validates. It never rounds, trims or defaults a field.
- The Settings form normalizes as you type: `Math.max(1, Number(e.target.value) || 1)` for the daily goal (`SettingsPage.tsx:289`) and `Math.max(3, Number(e.target.value) || 14)` for the quiet period (line 303).

These two halves disagree. The form never rounds, so typing `2.5` into the daily-goal number field stores `2.5`. The validator requires `integer(s.dailyGoal, 1)` (line 35). The result: the app can **export a backup that it then refuses to import** ("Invalid backup settings."). Meanwhile the validator accepts `stalePeriodDays: 1`, which the form would never produce (its floor is 3). A rule enforced in two places drifts; exercise 3 has you find and close this one.

## 6. Defense in depth, honestly described

It is tempting to say "interval 0 would crash the recurrence engine". Check before you say it. `matchesRecurrence` already clamps with `Math.max(1, rule.interval)` (`src/lib/recurrence.ts:33`), and `expandEvents` caps any scan at `MAX_DAYS_SCANNED = 4000` days (lines 17, 102). An `interval: 0` event would render as a daily series, not hang the tab.

So why reject it at import? Because the stored data would then disagree with what the user sees: the event editor shows the raw `recurrence.interval` (`src/features/calendar/EventEditor.tsx:274`) while the engine silently uses 1, and the editor itself never produces 0 (it clamps with `Math.max(1, ...)` at line 278). Rejecting at the boundary keeps the stored state meaningful; the clamp in the engine is a second line of defense for data that got in some other way (an older build, a hand-edited `localStorage`). Both layers are useful, and the reason for each is different.

## 7. Versioning: `!==`, not `>`

`parseBackup` rejects any version that is not exactly `BACKUP_VERSION` (`backup.ts:54-62`, constant at line 4). Accepting older versions would promise a migration that does not exist, because `validateBackupRecords` only knows the current shape. Two terms:

- **Backward compatibility**: a new build reads old files. Requires a migration step.
- **Forward compatibility**: an old build reads new files. Rarely possible, which is why version 99 is rejected with a clear message.

The honest design until a migration exists is the strict check. A future `migrateBackup(candidate)` would switch on `candidate.version`, upgrade one step at a time (`0 → 1`, `1 → 2`), then call the current validator. Note that each store also has its own `persist` `version: 1` (`calendar.ts:176`, `jobs.ts:141`, `settings.ts:52`); those version the `localStorage` format, which is a separate contract from the backup file format.

## 8. Validate-first is not the same as atomic

Because the parser is pure (it returns a value and writes nothing), a malformed file can never cause a partial import: the stores are untouched until every record has passed. But a *valid* file is applied as three independent writes (`SettingsPage.tsx:60-62`), each persisted to its own key. If the browser refuses the second write (for example, a storage quota error), the first is already saved. Validation cannot prevent that; only a single write boundary can (one combined `localStorage` value, or one IndexedDB transaction). Exercises 8 and 9 explore this.

## Write a decision note

Practice the sentence engineers use in design reviews: "We chose X because it preserves Y under Z. It does not yet solve W." For this code: "We validate the whole file before replacing any store because it guarantees a malformed file changes nothing. It does not make a valid import atomic across the three storage keys, and it does not check references between records."
