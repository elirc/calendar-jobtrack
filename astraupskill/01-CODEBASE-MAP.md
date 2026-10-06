# Codebase map and the import trace

[Course index](README.md)

## The problem this course is about

A backup is a JSON file the user can edit, truncate, or get from an older build. Before the worked change, import only checked that the top-level arrays and the settings object existed, so a file with `events: [null]`, an impossible date or duplicate IDs could be written straight into the stores. Now `parseBackup` hands every candidate to `validateBackupRecords`, which checks each nested record before anything is replaced.

## How the repository is laid out

| Folder | What lives there | Read for this course? |
|---|---|---|
| `src/types.ts` | Every domain type: `CalendarEvent`, `Category`, `JobApplication`, `StageChange`, `Settings` | Yes, first |
| `src/store/` | Three Zustand stores, each persisted to its own `localStorage` key | Yes, the `replaceAll` actions |
| `src/lib/` | Pure helpers: `backup.ts`, `backupValidation.ts`, `recurrence.ts`, `date.ts`, `demo.ts` | Yes |
| `src/features/settings/SettingsPage.tsx` | Export, import, sample data, delete everything | Yes, `handleImport` |
| `src/features/calendar/` | Month, week, day and agenda views, event editor | Only `colors.ts` |
| `src/features/jobs/`, `stats/`, `game/` | Board/table, charts, streaks and badges | No |
| `src/components/` | UI primitives (`Modal`, `ConfirmDialog`, `Toast`) and SVG charts | Only if you build the confirm-before-import exercise |
| `src/test/` | `factories.ts` (`makeEvent`, `makeApplication`) and `setup.ts` | Yes, for writing tests |

## The data model

Read [src/types.ts](../src/types.ts) once, slowly. Three details matter for import:

- **Two kinds of date string.** `LocalDateTime` is `YYYY-MM-DDTHH:mm` with no time zone (`types.ts:1-2`), used for event `start`/`end`. `DateKey` is `YYYY-MM-DD` (`types.ts:3-4`), used for `appliedDate`, history `date`, recurrence `until` and `exceptions`. `createdAt`/`updatedAt` are full ISO instants from `new Date().toISOString()`. The validator has a different check for each (chapter 2).
- **Optional fields.** `detachedFrom?` and `jobId?` on `CalendarEvent` (`types.ts:34,36`) may be absent; `recurrence` is never absent but may be `null` (`types.ts:30`). The validator treats "absent" and "null" differently for exactly these fields.
- **History is never empty.** `JobApplication.history` is documented as "Always contains at least the creation entry" (`types.ts:107`), and the store enforces it: `removeHistoryEntry` refuses to delete the last entry (`src/store/jobs.ts:127-129`). The validator mirrors that rule (`backupValidation.ts:125-127`).

## Where the data is stored

Each store wraps its state in Zustand's `persist` middleware, which serializes the state to `localStorage` whenever it changes:

| Store | `localStorage` key | `replaceAll` |
|---|---|---|
| [src/store/settings.ts](../src/store/settings.ts) | `questboard.settings.v1` (line 51) | `set({ ...DEFAULT_SETTINGS, ...settings })` (line 47) |
| [src/store/calendar.ts](../src/store/calendar.ts) | `questboard.calendar.v1` (line 175) | replaces events; empty categories fall back to `DEFAULT_CATEGORIES` (lines 169-170) |
| [src/store/jobs.ts](../src/store/jobs.ts) | `questboard.jobs.v1` (line 140) | `set({ applications })` (line 136) |

Note `partialize` in the settings store (`settings.ts:54`): only the fields `pickSettings` copies are written to storage. Remember this when you reach the "extra keys" question in chapter 4.

## Trace one import, file by file

1. **The file input.** `SettingsPage.tsx:345-355` is a hidden `<input type="file" accept="application/json,.json">`. Its `onChange` calls `handleImport(file)` and then resets `e.target.value = ''` (line 353) so choosing the same file twice still fires `onChange`.
2. **Read and parse.** `handleImport` (`SettingsPage.tsx:53`) does `parseBackup(await file.text())`. Nothing is written before the result is known.
3. **Shape checks.** `parseBackup` (`src/lib/backup.ts:38-88`) runs `JSON.parse` inside `try/catch`, then checks the `app` marker (line 51), the exact version (lines 54-62), the presence of the arrays (lines 63-80) and of settings (line 81).
4. **Record checks.** `validateBackupRecords(candidate)` (`backup.ts:85`, defined at `backupValidation.ts:4`) walks settings, the export timestamp, every category, event and application, and returns the first problem as a string, or `null`.
5. **Failure path.** If `result.ok` is false, `handleImport` shows a toast with `result.error` for 8 seconds (`SettingsPage.tsx:55-58`) and returns. No store has been touched.
6. **Success path.** Three separate replacements run in order: settings, calendar, jobs (`SettingsPage.tsx:60-62`). Each `replaceAll` triggers its own `persist` write. A toast then reports counts taken from the parsed backup, not re-read from the stores (lines 63-66).

```mermaid
flowchart LR
    F[file input<br/>SettingsPage:345] --> H[handleImport<br/>SettingsPage:53]
    H --> P[parseBackup<br/>backup.ts:38]
    P -->|shape ok| V[validateBackupRecords<br/>backupValidation.ts:4]
    P -->|error| T[toast, return]
    V -->|string| T
    V -->|null| R1[replaceSettings]
    R1 --> R2[replaceCalendar]
    R2 --> R3[replaceJobs]
    R1 -.persist.-> LS1[(settings.v1)]
    R2 -.persist.-> LS2[(calendar.v1)]
    R3 -.persist.-> LS3[(jobs.v1)]
```

The export path is the mirror image: `handleExport` (`SettingsPage.tsx:45-51`) calls `buildBackup` (`backup.ts:16-28`) with `pickSettings(settings)` so the store's action functions are not serialized.

## Reading order

1. [src/lib/backup.ts](../src/lib/backup.ts) lines 1-88: the `Backup` type, `buildBackup`, `parseBackup`.
2. [src/lib/backupValidation.ts](../src/lib/backupValidation.ts): read the helper predicates (lines 5-24) first, then each `for` loop.
3. [src/features/settings/SettingsPage.tsx](../src/features/settings/SettingsPage.tsx) lines 45-67: export and import handlers.
4. [src/lib/backup.test.ts](../src/lib/backup.test.ts): read the `it(...)` names before the bodies.
5. [src/test/factories.ts](../src/test/factories.ts): what a "valid" event and application look like in tests.

## Check your understanding

Answer each with a file and line, then check against the trace above.

1. Which function first decides that an import is invalid? (Trick: there are two candidates, depending on what is wrong.)
2. After a successful import, which three `localStorage` keys changed, and in what order were they written?
3. If `validateBackupRecords` returns a string, has any `set()` call run yet?
4. What does the success toast count: what is in the stores, or what was in the file?
5. Why does the file input clear its own value after each selection?

## Code style note

The repository uses single quotes and no semicolons. There is no Prettier config committed; match the surrounding file when you write code for the exercises.
