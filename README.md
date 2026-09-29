# Questboard

A personal calendar and a gamified job-application tracker in one local-first app.
Everything lives in your browser — no account, no server, no network calls.

React 19 · TypeScript · Vite · Tailwind v4 · Zustand · date-fns

---

## Running it

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Typecheck, then build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | Types only |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Watch mode |

The build uses hash routing, so `dist/` also works opened directly off the
filesystem with no server.

**First run is empty on purpose.** To see the charts, streaks and badges with
something in them, go to **Settings → Data → Load sample data** — it generates
five months of believable history. **Delete everything** puts it back.

---

## Calendar

Four views, all driven off the same event store:

- **Month** — six-week grid, drag an entry to another day to move it
- **Week** / **Day** — time grid with overlapping entries packed into lanes and a live "now" line
- **Agenda** — the next 60 days as a list

Entries have a title, notes, location, category, and can be all-day or timed
(including spanning several days).

**Repeats** are daily / weekly / monthly / yearly with an interval, optional
weekday selection, and an optional end date. A monthly series on the 31st simply
skips months that are too short rather than sliding to the 30th.

When you edit or delete one entry of a repeating series you choose the scope:

- **This entry only** — that occurrence is split out into its own standalone
  entry and the series records an exception for that date
- **The whole series** — the change applies to every occurrence; moving the
  entry to a different day shifts the whole series by that many days

**Customising:** categories are yours to rename, recolour, hide or delete
(Settings → Categories). Colours come from a fixed eight-slot palette rather than
a free colour picker, so every category stays legible in both light and dark
themes. Week start, 12/24-hour clock, visible day window, week numbers and the
default view are all settings.

### Keyboard shortcuts (calendar)

| Key | Action |
| --- | --- |
| `←` `→` | Previous / next period |
| `T` | Jump to today |
| `M` `W` `D` `A` | Month / Week / Day / Agenda |
| `N` | New entry |
| `/` | Focus search |
| `Esc` | Close the open dialog |

---

## Applications

Track each application through seven stages: **wishlist → applied → screening →
interview → offer**, plus **rejected** and **ghosted**.

- **Board** — a column per stage; drag a card to change its stage
- **Table** — sortable columns, with an inline stage dropdown

Each application records company, role, location, work mode, source, posting URL,
salary range, contact, tags, notes, and a **full activity timeline**. Every stage
change is appended to that timeline with its date, so the history is a real
record rather than just a current value — that history is what the funnel and
response-time stats are computed from.

A daily strip at the top shows today's count against your goal, your current and
best streak, and how many applications are still live.

Moving an application to **interview** drops a placeholder on the calendar two
days out (toggleable in Settings) for you to drag to the real slot.

---

## Stats

- **Applications over time** — by day, week or month over 30d / 90d / 12m / all
  time, with empty periods kept visible so gaps in effort show
- **Pipeline funnel** — how far applications get, and the conversion between
  each stage
- **Activity map** — a year of daily activity, shaded against *your* goal rather
  than an absolute count
- **Breakdowns** — by source, by current stage, by work mode
- **Which sources actually convert** — interview rate per source, for sources
  with enough volume to mean anything
- **Gone quiet** — live applications with no activity for N days
- Reply rate, ghost rate, median days to first reply, applications per interview

Every chart has a hover tooltip; the time series has a table view for the exact
numbers.

---

## Progress

- **XP and levels** — XP for applications sent, stages reached, offers, days
  that met your goal, activity logged and entries scheduled. The Progress page
  shows the full ledger, so the number is never a mystery.
- **Streaks** — a day counts once it hits your daily goal. An unfinished today
  doesn't break a run that's alive through yesterday.
- **16 badges** across bronze/silver/gold, each with visible progress toward the
  next one. Unlocking one raises a toast the moment its condition becomes true.

Set the daily goal in Settings — it drives streaks, the heatmap shading and the
goal-day XP.

---

## Your data

Everything is in `localStorage` under three keys (`questboard.settings.v1`,
`questboard.calendar.v1`, `questboard.jobs.v1`). Nothing is transmitted anywhere.

That also means clearing site data wipes it, so **Settings → Data** has:

- **Export backup** — full JSON snapshot (settings, categories, events, applications)
- **Import backup** — validated before anything is written; a malformed or
  foreign file is rejected outright rather than half-applied
- **Applications as CSV** — for spreadsheets
- **Delete everything** — behind a confirmation

---

## Project layout

```
src/
  components/
    charts/        hand-rolled SVG/CSS charts + the shared chart frame
    layout/        app shell, nav, level card
    ui/            button, modal, fields, toasts, badges
  features/
    calendar/      views, event editor, recurrence UI
    jobs/          board, table, editor, daily goal strip
    stats/         stats page + analytics.ts (all the pure maths)
    game/          rules.ts (XP, levels, badges) + progress page
    settings/      settings page
  lib/             dates, recurrence expansion, backup, demo data
  store/           three persisted Zustand stores
  test/            setup + factories
```

The logic worth trusting lives in pure modules — `lib/recurrence.ts`,
`features/stats/analytics.ts`, `features/game/rules.ts`, `lib/backup.ts` — and
those are where the tests are concentrated (90 tests covering recurrence
expansion, streak edge cases, funnel maths, XP/levels, backup validation, lane
packing, the stores, and a full-app render of every page with populated data).

### On colour

Chart and UI colours are one system: a fixed eight-slot categorical palette
validated for colourblind separation and surface contrast, a single-hue
sequential ramp for the heatmap, and an ordinal ramp for the funnel. Dark mode is
a deliberately re-stepped set of the same hues, not an automatic inversion —
so "low" still means "close to the surface" in both themes. Stage identity is
always a coloured dot *beside* a text label, never coloured text and never colour
alone.

## Junior SWE learning course

[Start the detailed Astra upskilling course](astraupskill/README.md): runtime schemas, nested records and import boundaries, with a codebase map, worked implementation, executable examples, debugging labs, exercises and solution discussions.
