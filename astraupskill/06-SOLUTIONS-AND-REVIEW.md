# Solutions and engineering review

[Course index](README.md) · [Practice prompts](05-PRACTICE.md)

Attempt each exercise before using these notes. These are solution approaches and review criteria, not claims that every extension has been implemented. The actual completed behavior is described in the worked-change chapter.

## Existing implementation

Backup parsing validates supported version, settings, category/event/application IDs, real dates, recurrence bounds, nested history and salary relationships before approving replacement.

The key model is: The browser stores calendar events, categories, job applications and settings with Zustand/localStorage. Events can recur and reference job IDs. Applications have a current stage plus StageChange history. A Backup contains all four stores, app marker, version and exportedAt.

The worked fixture should behave as follows: A backup created by buildBackup still imports. Change an event start to 2026-02-30T09:00, set recurrence interval to zero, duplicate an ID, empty required application history or invert salary bounds: parseBackup returns an error before store replacement.

## Extension solutions

### Exercise 1

**Prompt:** Display an import summary before replacing local data.

**Approach:** Count validated events/applications/categories and show exportedAt. Do not mutate stores until the user chooses the replacement action.

**Review:** the summary must be computed from the parsed and validated backup (counts of events, applications, categories and `exportedAt`) and shown before any `replaceAll` call; a test renders the summary for a valid file and asserts no store changed until the confirm action runs.

### Exercise 2

**Prompt:** Show a helpful field path in validation errors.

**Approach:** Carry the collection index and field name through validation, such as events[2].recurrence.interval, while keeping raw file contents out of generic error logs.

**Review:** the message must carry the collection index and field name (`events[2].recurrence.interval`) produced by `validateBackupRecords`, and must not include raw file contents; assert the exact path string in a test and show that a valid file still parses.

### Exercise 3

**Prompt:** Simulate storage failure between replacing two stores.

**Approach:** Use disposable storage and throw on the second write. Observe which stores changed and document the gap rather than asserting an unsupported all-or-nothing guarantee.

**Review:** stub `localStorage.setItem` to throw on the second call, import a valid file, then read all three keys back: document exactly which stores changed and which did not; the test must not assert all-or-nothing, because the current code does not provide it.

### Exercise 4

**Prompt:** Move backup replacement to a single transactional persistence boundary.

**Approach:** Use a single IndexedDB transaction or one versioned localStorage value. Plan migration and publish UI state only after the commit succeeds.

**Review:** the design must name the single boundary (one versioned `localStorage` value or one IndexedDB transaction), show that UI state is published only after the commit resolves, and include a migration plan for existing per-store keys.

### Exercise 7 — referential check on categoryId

Reference (reject policy):

```ts
const categoryIds = new Set(value.categories.map((c: { id: string }) => c.id));
for (const [i, e] of value.events.entries()) {
  if (!categoryIds.has(e.categoryId))
    return `events[${i}].categoryId ${JSON.stringify(e.categoryId)} is not a category in this backup.`;
}
```

Reference test skeleton: `parseBackup(JSON.stringify({ ...validBackup(), events: [{ ...makeEvent(), categoryId: "missing" }] }))` -> `ok === false` and `error` matches `/events\[0\]\.categoryId/`.

Review: the check must run before any store is replaced (validation happens in `parseBackup`, the stores are touched only in `handleImport` after `result.ok`), and the message must carry the index so a user can find the row in a large file. If you chose remap instead, show where the default category comes from and prove the original file is not modified.

## Review questions with answer guidance

**Why not trust input just because it came from this UI?** A caller can bypass the UI, a saved file can be edited, and older data can have a different shape. Validate at the boundary that owns the operation.

**Why keep the id stable?** It identifies the same domain record across views and edits. Changing it can create duplicates, disconnect child records or make reconciliation impossible.

**What makes the failure test meaningful?** It observes the promised state invariant. For this project, explain exactly why the failing scenario in [src/lib/backup.test.ts](../src/lib/backup.test.ts) would detect the original or a plausible regression.

**What does the test not prove?** A bounded suite does not prove all concurrency, browsers, deployment configurations or unrelated domain behavior. Name the real limitation from this lesson instead of adding a generic disclaimer.

**When should you extract a helper?** When it isolates a coherent responsibility, makes an invariant clearer or enables a meaningful test without duplicating application logic. A pure validator and a shared persistence boundary are common examples, but do not abstract solely to increase the number of files.

## A sample change explanation

“The previous behavior was: Backup parsing checked only outer arrays/settings presence, so malformed events, recurrence, application history or duplicate IDs could reach the stores. I changed the implementation so that: Backup parsing validates supported version, settings, category/event/application IDs, real dates, recurrence bounds, nested history and salary relationships before approving replacement. The strongest evidence is the regression that exercises the worked fixture and checks authoritative state. A remaining design question is the final stretch exercise.”

Replace that explanation with your own words and actual test results. A strong junior engineer can connect a concrete user problem to code, verification and a clearly stated limit. Completing that explanation independently is the final checkpoint for this course.
