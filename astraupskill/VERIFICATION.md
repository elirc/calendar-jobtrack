# Verification record and limits

[Course index](README.md)

## Original delivery (September 8, 2026)

The backup-validation change was verified in an isolated working copy before being applied to this repository. Recorded results:

| Check | Result |
|---|---|
| `npm run build` | Passed |
| `npm test` | Passed |
| `npm run typecheck` | Passed |
| Chromium: import a malformed backup through the Settings screen | Rejected through the real import screen |
| Chromium: 390px viewport screenshot | Document width 390px (layout smoke check only) |

The change added two `it()` blocks to `src/lib/backup.test.ts` (the two in `describe('nested backup validation')`); the rest of the suite was inherited and re-run as a regression gate. Toolchain: Node 22.16.0, npm 10. The logs, screenshots and pre-change backups from that run were kept outside this repository and are not available here.

## Course refinement (October 6, 2026)

The course text was rewritten against the code at this commit. No source files were changed. What was checked, and how:

- **Every file path** linked or cited in the course exists in the repository (scripted check).
- **Line citations** were spot-checked against the current files, including every row of the `validateBackupRecords` table in chapter 3.
- **Test inventory** in chapter 4 is a static count of `it(`/`test(` calls per file (90 calls; the `it.each` in `App.test.tsx` expands to 4 cases, so 93 executed cases). The suite was **not** run during this refinement (no dependency install was done). Run `npm test` to get the live number.
- **Validator behaviour** claimed in chapters 3, 4 and 7 (which inputs are rejected, with which message, and which gaps are accepted) was confirmed by running the unmodified `validateBackupRecords` under Node 22's `--experimental-strip-types` against a minimal valid backup and one mutation at a time. Results included: `dailyGoal: 2.5` → `Invalid backup settings.`; `categoryId: "missing"`, `jobId: "nope"`, `createdAt: "x 2026"`, `stalePeriodDays: 1`, an extra settings key, `byWeekday: [1,1,1]` and `until` before the start → all `null` (accepted).
- **The shared-fixture problem** in `backup.test.ts` (chapter 3, exercise 1) was confirmed by replaying the six mutations in order with `settings` shared by reference, as `validBackup()` does: the salary mutation returned `Invalid backup settings.`, and a fresh `validBackup()` after the loop also returned `Invalid backup settings.`.
- **`Date.parse` leniency** quoted in chapter 2 was observed in Node 22: `new Date('2026-02-30').toISOString()` → `2026-03-02T00:00:00.000Z`; `Date.parse('1')` and `Date.parse('x 2026')` both return finite numbers.

## Limits

- Exercises are learner work. None of them is implemented in the repository, and their **Check** lines describe the expected result of a correct solution, not something already passing (except where an exercise says "passes today").
- Exercise 8's outcome (what survives a failed second write) is deliberately not predicted here; it depends on Zustand's `persist` internals, and the point is to observe it.
- Browser behaviour described in chapter 7 (breakpoints, Local Storage values) was reasoned from the source, not re-run in a browser during this refinement.
- This is a focused course on one import boundary, not an audit of the whole app.
