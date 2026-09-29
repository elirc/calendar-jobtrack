# Concepts explained from first principles

[Course index](README.md)

## The central idea: runtime schemas, nested records and import boundaries

Casting JSON to Backup tells TypeScript to trust the programmer; it does not inspect the file. A valid outer object can still contain events:[null] or recurrence.interval=0. The latter can break recurrence generation or create excessive work. Validate nested values at the import boundary before passing them to any replaceAll action.

Duplicate IDs are a data-integrity problem even when every individual row is otherwise valid. React keys, store updates and references all rely on identity. The validator checks uniqueness within each record collection and each application history. It validates real calendar dates and increasing local event times without converting local appointments into UTC instants. An unknown category ID remains compatible with the existing display fallback.

The parser is pure: it returns either a validated backup or an error. Purity makes malformed cases easy to test without touching storage. Actual replacement still spans multiple localStorage-backed stores; validating first prevents malformed input from causing partial replacement, but a quota failure during later writes is a separate atomicity problem. A future redesign could store one versioned document or use one IndexedDB transaction.

## Invariants: a precise way to describe correctness

An invariant is a rule that must remain true before and after an operation. “The app works” is too broad to test. “A failed import writes no records” or “editing preserves the record id” gives you something observable. For this project, derive your invariants from this behavior:

> Backup parsing validates supported version, settings, category/event/application IDs, real dates, recurrence bounds, nested history and salary relationships before approving replacement.

Turn each sentence into a small state table. The columns are initial state, input, expected final state and expected feedback. Include one rejected input and one retry/repeated action where relevant. A useful invariant should be meaningful even if the implementation changes from an array to a database or from one UI component to another.

## Validation versus normalization

Validation rejects values the operation cannot accept. Normalization converts acceptable values to the representation the rest of the program expects. Trimming a comparison string is normalization; rejecting an empty required field is validation. Neither operation should silently invent facts. If a quantity is free-form text, do not guess a numerical interpretation. If an imported record is malformed, do not quietly save only the convenient subset unless that is the explicit product policy.

Apply this distinction to the data model:

The browser stores calendar events, categories, job applications and settings with Zustand/localStorage. Events can recur and reference job IDs. Applications have a current stage plus StageChange history. A Backup contains all four stores, app marker, version and exportedAt.

Which fields can be omitted? Which can be empty? Which have a bounded vocabulary? Which have stable identity? Write those answers down before adding another conditional. A schema is simply an explicit description of that expected shape and meaning.

## State transitions and failure boundaries

Every change has an ordering. If memory changes first and persistence fails, the UI can show data that will disappear after reload. If persistence succeeds first and rendering fails, the stored data may be correct while the screen is stale. There is no universal answer for every feature, but the choice must be deliberate and observable. The worked change makes one specific promise; the tests check that promise.

A promise represents an operation that completes later. `await` does not make it infallible or atomic; it gives the caller a place to handle success and rejection. Similarly, calling several functions inside one `try` block does not create a database transaction. Atomicity must come from a storage operation or transaction boundary that actually provides it.

## Identity, representation and derived values

Keep a stable id when updating an existing record. Compute display-only values from authoritative data when feasible, so there are fewer independently mutable facts to keep synchronized. Be careful when converting between strings and numbers: `Number('')` is zero, JSON cannot faithfully represent Infinity, and a date string can have different semantics from a timestamp. The specific conversions in this lesson are visible in the worked source, so step through them with a concrete value.

## Small design decisions deserve explanations

Before extracting a new abstraction, explain what repeated responsibility it would own. A helper that merely renames one expression may add little. A pure validator or one transaction boundary can make an important guarantee easier to test. Prefer an explanation tied to this project’s behavior over a rule such as “all code must use a particular pattern.”

Write a short decision note: “We chose X because it preserves Y under Z. It does not yet solve W.” Use the limitations in the worked example to fill in those letters. This is the beginning of engineering judgment: choosing a bounded solution and accurately describing its limits.

## The version check: `!==`, not `>`

`parseBackup` (`src/lib/backup.ts:61`) rejects any backup whose `version` is not exactly `BACKUP_VERSION`. The obvious alternative, `version > BACKUP_VERSION`, would accept older files, which sounds friendlier but is a promise this code cannot keep: an older file has an older shape, and `validateBackupRecords` only knows the current one. Two terms to keep apart: **backward compatibility** means a new build can read old files (it needs a migration path); **forward compatibility** means an old build can read new files (almost never true, which is why version 99 is rejected with a clear message). The strict check is the honest choice until a `migrateBackup(candidate)` exists, whose shape would be a switch on `candidate.version` that upgrades one step at a time (`0 -> 1`, `1 -> 2`) and then hands the result to the current validator. The new test pins the lower bound: a `version: 0` file is rejected, not silently accepted as "older is fine".

