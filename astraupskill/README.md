# Calendar + Jobtrack: validate the whole backup

A hands-on course for a junior engineer, built on this repository (the app calls itself **Questboard**: a local-first calendar plus a gamified job-application tracker). The skill it teaches is **runtime validation at an import boundary**: what TypeScript cannot check for you, how this app checks it anyway, and where those checks still have gaps.

The implementation already exists. You study it, test its edges, then extend it yourself.

## What you will be able to do

- Trace a backup file from the `<input type="file">` in Settings to the three persisted Zustand stores.
- Explain why `data as Backup` checks nothing, and what `validateBackupRecords` checks instead.
- Predict the exact error message a malformed backup produces, before running it.
- Find validation gaps (things the validator accepts that it arguably should not) and pin them with tests.
- Explain why "validate first" prevents a malformed import from half-applying, and why it still does not make the import atomic.

## Prerequisites

TypeScript basics (union types, type guards, `unknown`), React state and event handlers, and `JSON.parse`. You do not need to know Zustand in advance; chapter 1 shows the three lines of it that matter.

## Start the project

```powershell
npm install
npm run dev        # Vite prints the local URL (default http://localhost:5173)
npm test           # vitest run: 8 test files
npm run typecheck  # tsc -b --noEmit
npm run build      # typecheck, then vite build
```

There is no server and no database. All data lives in `localStorage` under three keys (`questboard.settings.v1`, `questboard.calendar.v1`, `questboard.jobs.v1`), scoped to the page's origin, so changing host or port gives you an empty app. Use **Settings → Data → Load sample data** to get realistic records, and **Export backup** to get a real file to experiment with.

The course was verified with Node 22 / npm 10. `package.json` uses caret ranges and the lockfile is committed, so `npm install` reproduces the tested versions.

## Reading and practice order

1. [Codebase map and the import trace](01-CODEBASE-MAP.md)
2. [Concepts, explained through this code](02-CONCEPTS.md)
3. [The worked change: `parseBackup` and `validateBackupRecords`](03-WORKED-CHANGE.md)
4. [Tests, gaps and debugging](04-TESTING-AND-DEBUGGING.md)
5. [Exercises, easy to hard](05-PRACTICE.md)
6. [Solutions and reviewer notes](06-SOLUTIONS-AND-REVIEW.md)
7. [Trace lab: predict, run, compare](07-TRACE-LAB.md)
8. [Verification record and limits](VERIFICATION.md)

## Your first session (about 90 minutes)

1. Run the app, load sample data, export a backup, and open the JSON file in an editor. Find one event, one application and its `history`.
2. Read chapter 1 with [src/lib/backup.ts](../src/lib/backup.ts) and [src/lib/backupValidation.ts](../src/lib/backupValidation.ts) open side by side.
3. Edit your exported file so one event starts on `2026-02-30T09:00`, import it, and read the toast. Then check that your data is unchanged.
4. Run `npm test` and find the test in [src/lib/backup.test.ts](../src/lib/backup.test.ts) that covers what you just did.
5. Do exercise 1 in chapter 5.

Keep a learning log with four columns: prediction, observed result, explanation, next question. A wrong prediction is the most useful entry, because it shows where your mental model differs from the code.

## Scope

This course covers backup import (`parseBackup` → `validateBackupRecords` → `handleImport`). The calendar recurrence engine, the job board and the game rules are only touched where they explain an import decision. The exercises are learner work; none of them are implemented in the repository.
