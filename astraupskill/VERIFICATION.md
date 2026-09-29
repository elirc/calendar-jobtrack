# Verification: Calendar + Jobtrack: validate the whole backup

[Course index](README.md)

Verified September 8, 2026 in isolated working copies before application to the original folder.

| Check | Result |
|---|---|
| build | Passed |
| tests | Passed |
| typecheck | Passed |
| Chromium interaction | Passed |

Automated test cases: **2 delivered by this change** (two `it()` blocks appended to `src/lib/backup.test.ts`). The inherited Questboard suite of 92 cases across 8 files was re-run as a regression gate, not authored here.

## Tested behavior

A backup created by buildBackup still imports. Change an event start to 2026-02-30T09:00, set recurrence interval to zero, duplicate an ID, empty required application history or invert salary bounds: parseBackup returns an error before store replacement.

The course contains additional hand-worked examples and optional exercises. These are not counted as implemented tests.

## Environment and scope

Node 22.16.0 and dependencies installed in the isolated verification workspace were used. The exact dependency versions are recorded with the batch evidence. Floating dependency declarations remain floating; a clean dependency install was not repeated in every original folder.

The built React app was opened in a fresh Chromium browser context. A malformed backup was rejected through its real import screen. Automated tests also exercise nested validation and preservation of existing data.

The browser screenshot was also captured at a 390px viewport. Measured document width: 390px. This is a layout smoke check, not a complete accessibility or device audit.

## Reproduce

From this project root, install its declared dependencies:

```powershell
npm install
npm run dev
```

Open the local Vite URL. This app stores its data in the browser, so no API process or PostgreSQL service is required. Keep using the same origin: changing the hostname or port selects a different browser storage area.

```powershell
npm test
npm run build
```

The existing Vitest suite runs alongside the new import regressions. Use synthetic records and a separate browser profile for practice resets. The test fixtures use fresh simulated storage. A browser check separately verifies the built app in Chromium. Export a copy of learning progress before experimenting with restore behavior.

This app uses Zustand/localStorage. parseBackup is pure and approves records before the calling UI replaces stores. Validation is not a transaction across the later storage writes.

Reading the diff: the files Astra touched were re-saved with CRLF line endings and Prettier formatting, so a plain `diff` shows whole files as changed. Compare with `git diff -w`, or `diff -r --strip-trailing-cr -w <backup> <project>` against the pre-change backup, to see only the real edits.

## Limits

The parser is pure: it returns either a validated backup or an error. Purity makes malformed cases easy to test without touching storage. Actual replacement still spans multiple localStorage-backed stores; validating first prevents malformed input from causing partial replacement, but a quota failure during later writes is a separate atomicity problem. A future redesign could store one versioned document or use one IndexedDB transaction.

These are focused learning improvements, not a production-readiness certification. Existing integrations and all optional exercises are outside the checked boundary unless named above.

Delivery hashes and local course links are checked after applying the files. Logs, screenshots, diffs and backups are in AstraOrganized2/astrafinalplan/implementation/batch04. The combined report is AstraOrganized2/astrdocs/ALL_75_PROJECTS_REPORT.md.
