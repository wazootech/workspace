---
name: board
description: Audits every open wazootech organization Project (discovered dynamically, with each project's live fields) and the open repository milestones, and edits one item on one open project safely. Use when asked to audit, check, or reconcile the projects, to verify a triage run's report, or before changing any field of a project item.
---

# Organization projects

The open wazootech Projects (such as Wazoo Platform (Alpha) and Wazoo Twins
(Alpha)) and the open repository milestones are human-curated release cutoffs.
A person decides which issues belong in a cutoff. These scripts never add an
issue to a project unless a person asks for that exact add with `--add`.

`audit.ts` only reads: it writes nothing to GitHub and creates no files.
`edit.ts` is the one script here that writes.

Both scripts find projects by listing the organization's projects, so a new
project is picked up and a closed project is dropped without a code change.
No project ID or number is hard-coded.

## Run the audit

Needs an authenticated `gh` with access to the org projects, and Node 22.18 or
newer, or Bun. From the workspace root:

```sh
bun .agents/skills/board/scripts/audit.ts
bun .agents/skills/board/scripts/audit.ts --project 1
```

Without `--project`, every open project is audited. `--project <number>` audits
one open project; a closed project is reported as NOT RUN.

## Read the output

Paste the report exactly as printed. Do not rewrite its counts, drop its links,
or add items to its lists. If you acted on anything, run it again and paste the
new report.

A check printed as `NOT RUN` did not pass. The script exits 1 when any check did
not run.

For each open project the report gives its number, title, URL, item counts and
live single-select fields, then:

- **Closed issues whose Status is not Done**: safe to set Done with `edit.ts`.
- **Open items missing triage fields**: open items with no value for a triage
  field that exists on that project (`Status`, `Priority`, `Category`,
  `Subsystem`). Open items marked Done are skipped, and so are issues the
  project's README lists as intentionally not project items.
- **Open In Progress items and merged linked fixes**: report-only. A merged fix
  does not show that production runs it. Never set Status to Done from this
  list.
- **Open high-priority (`Critical`, `High`, `P0`, `P1`) or In Progress items not
  updated for 14 days**: report-only.
- **Open issues whose Status is Done**: report-only. Never edit these except to
  move Status off Done as its own edit.

After the projects, the report lists the **open repository milestones** in
unarchived repos with open and closed counts, flags a milestone with 0 open
issues as ready to close, and lists open milestone issues not updated for 14
days. Milestones are report-only: closing a milestone or changing its issues is
a human decision.

The last section is **advisory**: up to 5 issues opened in the last 24 hours in
repos that have items on an open project, which are not on any open project.
Dependency dashboards and obvious chores are left out. Suggest them to a person;
never add them.

## Priority rubric

For projects whose `Priority` options are `Critical`, `High`, `Medium`, `Low`:

- `Critical`: a stability, security, privacy, or data-integrity blocker for the
  release.
- `High`: a core bug; auth, quota, billing, CI, or deploy problems; or work that
  is In Progress.
- `Medium`: a standard feature or docs item for the release.
- `Low`: polish or chores.

Leave Priority unset if unsure. Only fill fields that are empty; never
overwrite a value a person set.

## Edit an item

Mark an item Done only when its issue is ready to close, and do that by closing
the issue: the project then sets Done. A project's Auto-close workflow can close
an issue marked Done, and editing another field of an open Done item has closed
it too. Change project fields only with this script, from the workspace root:

```sh
bun run board:edit --project 1 worlds-api#176 "Status=In Progress"
bun run board:edit --project 1 stream#39 Priority=Low
bun run board:edit --project 1 stream#39 Priority=
```

`--project <number>` is required (`--project=<number>` and `--project-number
<number>` also work). The script refuses a closed project, and refuses a
project that does not exist. Field names and option names must match that
project's live fields exactly, and `Field=` clears a field; an unknown name is
refused with the list of valid names. Only single-select fields can be edited.

The script refuses to mark an open item Done, and to edit an open item marked
Done except to move it off Done as its own edit. After writing it waits 15
seconds, then exits 1 if the item changed state or shows another value. It
checks only the item it edited, and it cannot stop an edit made any other way.

Add `--add` to put an open issue on that project first, only when a person asks.
An issue already on the project is only edited, and a closed issue is refused:

```sh
bun run board:edit --project 1 --add memory#103 Status=Todo Priority=Medium
```

## Test

```sh
bun run board:test
```
