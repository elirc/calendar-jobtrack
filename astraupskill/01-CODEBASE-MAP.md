# Codebase map and reading order

[Course index](README.md)

## The problem this project solves

Backup parsing checked only outer arrays/settings presence, so malformed events, recurrence, application history or duplicate IDs could reach the stores. The improvement you will study is: Backup parsing validates supported version, settings, category/event/application IDs, real dates, recurrence bounds, nested history and salary relationships before approving replacement.

## Data model

The browser stores calendar events, categories, job applications and settings with Zustand/localStorage. Events can recur and reference job IDs. Applications have a current stage plus StageChange history. A Backup contains all four stores, app marker, version and exportedAt.

An object is a named collection of fields. An array is an ordered collection of values. An id answers “which record?”; an index answers “where is it in this array right now?” Those questions are different whenever the list can be filtered, reordered or edited. Persisted data is the form that must survive a process/page restart. Derived data can be recomputed from that persisted state.

## Trace one action

1. The Settings UI reads an uploaded JSON backup.
2. JSON parsing yields unknown runtime values.
3. The import validator checks nested records, identity and numeric/date constraints.
4. A valid result reaches the existing replacement operation.
5. The storage layer writes the accepted candidate according to its documented boundary.
6. The UI reloads or renders the saved result and reports rejected input.

```mermaid
flowchart LR
    A[Input or user action] --> B[Validate and normalize]
    B --> C[Compute intended change]
    C --> D[Commit at the state boundary]
    D --> E[Return or render observed state]
    B --> F[Explain invalid input]
    D --> G[Handle a failed write]
```

This diagram names responsibilities, not necessarily separate files. A small browser program can keep them in app.js. A larger API spreads them across controllers, services and models. Follow the actual sequence above rather than assuming every repository has the same architecture.

## Where to read first

1. [src/lib/backupValidation.ts](../src/lib/backupValidation.ts): locate `validateBackupRecords` and read its inputs, branches and return/side effects.
2. [src/lib/backup.test.ts](../src/lib/backup.test.ts): read the scenario names before the helper code.
3. The root [README](../README.md): connect setup and the larger application workflow.

## Source navigation

- [src/App.test.tsx](../src/App.test.tsx)
- [src/App.tsx](../src/App.tsx)
- [src/components/charts/ChartFrame.tsx](../src/components/charts/ChartFrame.tsx)
- [src/components/charts/ColumnChart.tsx](../src/components/charts/ColumnChart.tsx)
- [src/components/charts/Funnel.tsx](../src/components/charts/Funnel.tsx)
- [src/components/charts/HBarChart.tsx](../src/components/charts/HBarChart.tsx)
- [src/components/charts/Heatmap.tsx](../src/components/charts/Heatmap.tsx)
- [src/components/charts/StatTile.tsx](../src/components/charts/StatTile.tsx)
- [src/components/charts/scale.ts](../src/components/charts/scale.ts)
- [src/components/layout/AppShell.tsx](../src/components/layout/AppShell.tsx)
- [src/components/ui/Button.tsx](../src/components/ui/Button.tsx)
- [src/components/ui/ConfirmDialog.tsx](../src/components/ui/ConfirmDialog.tsx)
- [src/components/ui/EmptyState.tsx](../src/components/ui/EmptyState.tsx)
- [src/components/ui/Field.tsx](../src/components/ui/Field.tsx)
- [src/components/ui/Modal.tsx](../src/components/ui/Modal.tsx)
- [src/components/ui/Segmented.tsx](../src/components/ui/Segmented.tsx)
- [src/components/ui/StageBadge.tsx](../src/components/ui/StageBadge.tsx)
- [src/components/ui/Toast.tsx](../src/components/ui/Toast.tsx)
- [src/features/calendar/AgendaView.tsx](../src/features/calendar/AgendaView.tsx)
- [src/features/calendar/CalendarPage.tsx](../src/features/calendar/CalendarPage.tsx)
- [src/features/calendar/EventChip.tsx](../src/features/calendar/EventChip.tsx)
- [src/features/calendar/EventEditor.tsx](../src/features/calendar/EventEditor.tsx)
- [src/features/calendar/MonthView.tsx](../src/features/calendar/MonthView.tsx)
- [src/features/calendar/TimeGridView.test.ts](../src/features/calendar/TimeGridView.test.ts)
- [src/features/calendar/TimeGridView.tsx](../src/features/calendar/TimeGridView.tsx)
- [src/features/calendar/colors.ts](../src/features/calendar/colors.ts)
- [src/features/game/ProgressPage.tsx](../src/features/game/ProgressPage.tsx)
- [src/features/game/rules.test.ts](../src/features/game/rules.test.ts)
- [src/features/game/rules.ts](../src/features/game/rules.ts)
- [src/features/game/useGame.ts](../src/features/game/useGame.ts)
- [src/features/jobs/BoardView.tsx](../src/features/jobs/BoardView.tsx)
- [src/features/jobs/DailyGoalStrip.tsx](../src/features/jobs/DailyGoalStrip.tsx)
- [src/features/jobs/JobEditor.tsx](../src/features/jobs/JobEditor.tsx)
- [src/features/jobs/JobsPage.test.tsx](../src/features/jobs/JobsPage.test.tsx)
- [src/features/jobs/JobsPage.tsx](../src/features/jobs/JobsPage.tsx)
- [src/features/jobs/TableView.tsx](../src/features/jobs/TableView.tsx)
- [src/features/jobs/stageMeta.ts](../src/features/jobs/stageMeta.ts)
- [src/features/settings/SettingsPage.tsx](../src/features/settings/SettingsPage.tsx)
- [src/features/stats/StatsPage.tsx](../src/features/stats/StatsPage.tsx)
- [src/features/stats/analytics.test.ts](../src/features/stats/analytics.test.ts)
- [src/features/stats/analytics.ts](../src/features/stats/analytics.ts)
- [src/lib/backup.test.ts](../src/lib/backup.test.ts)
- [src/lib/backup.ts](../src/lib/backup.ts)
- [src/lib/backupValidation.ts](../src/lib/backupValidation.ts)
- [src/lib/cn.ts](../src/lib/cn.ts)
- [src/lib/date.ts](../src/lib/date.ts)
- [src/lib/demo.ts](../src/lib/demo.ts)
- [src/lib/id.ts](../src/lib/id.ts)
- [src/lib/recurrence.test.ts](../src/lib/recurrence.test.ts)
- [src/lib/recurrence.ts](../src/lib/recurrence.ts)
- [src/main.tsx](../src/main.tsx)
- [src/store/calendar.ts](../src/store/calendar.ts)
- [src/store/jobs.ts](../src/store/jobs.ts)
- [src/store/settings.ts](../src/store/settings.ts)
- [src/store/stores.test.ts](../src/store/stores.test.ts)
- [src/types.ts](../src/types.ts)
- [src/vite-env.d.ts](../src/vite-env.d.ts)
- [vite.config.ts](../vite.config.ts)

## A practical reading technique

At each function boundary, write down the value coming in, the value going out and any side effect. A side effect includes a storage write, SQL query, network request, timer registration or DOM update. If a function calls another function, inspect only that next dependency until you can finish the chosen trace. Return to unrelated files later.

For this lesson, start with: **A backup created by buildBackup still imports. Change an event start to 2026-02-30T09:00, set recurrence interval to zero, duplicate an ID, empty required application history or invert salary bounds: parseBackup returns an error before store replacement.** Mark where the id, time, amount or other important value changes representation. For example, JSON serializes values into text; a date field may be a calendar string; SQL aggregates may return a different type from individual rows. Representation changes are common bug locations.

## Check your understanding

Without reading the solution, answer: Who owns the mutable state? Which input is untrusted? Which function first decides whether the operation is valid? What survives reload or restart? What observation would prove that the operation partially failed? Point to a source file for each answer, rather than describing a generic app from memory.

## Code style note

The repository uses single quotes and no semicolons (see `src/App.tsx`); the files touched by this course were reformatted to match, so a `git diff` of `src/lib/backup.ts` shows behavior, not punctuation. There is no `.prettierrc`; if you add one, use `{ "singleQuote": true, "semi": false }`.

