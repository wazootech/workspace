# Wazoo Technologies workspace guide

This workspace root (`wazootech/workspace`) federates Wazoo Technologies
repositories via [`workspace.json`](workspace.json).

## Context routing

Do not duplicate child repo guidance here. Route to local docs and source code:

- **Child repos**: Read local `AGENTS.md`, `README.md`, or `skills/` before
  working inside any child directory under `repos/`.

- **Company brain**: [`repos/memory`](repos/memory) is the org's brain of record
  — the durable, typed record of how Wazoo operates and what it knows, validated
  by the wiki CLI and canonical at `memory.wazoo.dev`. GitHub issues, pull
  requests, and boards stay the source of truth for work state; the brain holds
  the context those items link. The former `wazoopedia` repository was archived
  and renamed to `memory`, so a surviving `wazoopedia` reference is stale —
  route it to `repos/memory` rather than reviving the old repo.
- **Workspace CLI**: For workspace CLI usage and task execution, see
  [`repos/workspace-cli/skills/wspace/SKILL.md`](repos/workspace-cli/skills/wspace/SKILL.md)
  and [`workspace-cli`](repos/workspace-cli).
  - **Recurring state check**: run `wspace check` at session launch **and**
    again before finishing every session to confirm the latest workspace state
    (and catch strays/state changes created mid-session). Prefer
    `wspace check --json` over ad-hoc per-repo `ls`/`git status` probes.
  - **Triage outputs before finishing**: when `wspace check` reports a checkout
    DIRTY, or after you touch one, run `git status` there to see the paths.
    Commit intended work, add a precise ignore rule for local-only artifacts, or
    delete disposables in the same session. A recurring output class gets an
    ignore rule, not a reminder.
  - **Root checkout coverage**: `check` and `update` include the workspace root
    checkout itself (reported as `(workspace root)`), so a stale federation repo
    shows up as `DIVERGED` rather than silently drifting; untracked
    `repos/`/`worktrees/` content never marks it dirty.
- **Waiting-on rundowns**: for "what balls are in my court?", "what balls are in
  `<name>`'s court?", or any question about what is waiting on a person, invoke
  the [`waiting-on`](repos/wstack/skills/waiting-on/SKILL.md) skill from
  `wstack` rather than searching GitHub by hand. Pass `wazootech` as its scope
  unless the question reaches beyond Wazoo.
- **Wiki toolchain**: For wiki CLI usage, validation, and maintenance, see
  [`repos/wiki/skills/wiki/SKILL.md`](repos/wiki/skills/wiki/SKILL.md) and
  [`wiki`](repos/wiki).

**⚠ Worktree isolation always applies.** Even if a child repo's `AGENTS.md` does
not mention worktrees, the hard boundary in this file (below) is in effect. If
your cwd is inside `repos/<repo>/` and you need to make code changes, stop and
create a worktree first — regardless of what the child repo's docs say.

## Repository lanes

Three repositories describe the company. Each fact has one owner; the others
link to it and do not restate its rule.

| Repository           | Question it answers            | Owns                                                                                | Keeps out                            |
| -------------------- | ------------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------ |
| `workspace` (public) | How do I work here?            | Rules agents follow: worktrees, checks, merge authority, releases, skills, manifest | Company background, decision history |
| `company` (public)   | Who are we, and how do I join? | Roster, charters, onboarding, people norms                                          | Tooling, environments, deploy detail |
| `memory` (private)   | What do we know, and why?      | Decisions, positioning, dependency shape, vault layout                              | Step-by-step rules, work status      |

Anything about a single product stays in that product's repository. To place
something new, take the first line that applies:

1. Could it expose something sensitive? `memory`, or a private repository for
   secrets-adjacent material.
2. Would an agent do the wrong thing without it? Here, or that repository's
   `AGENTS.md`.
3. Does a newcomer need it to find their place? `company`.
4. Is it a lasting decision or fact with a reason? `memory`.

A pull request that renames or moves something searches the organization for the
old name.

## Core rules

### Manifest membership

- [`workspace.json`](workspace.json) is the single source of truth for
  allowlisted repositories checked out under `repos/`.
- The manifest lists current repositories only. Remove an entry when its
  repository is archived; an archived repo is not a dependency anyone should
  clone, and the manifest is read as a dependency list.
- An entry must be readable by whoever checks this workspace out. `memory`,
  `memsdk-e2e`, `computer`, `data`, `data-memory`, `dude`, `gtm`,
  `wazoobench-data`, and `wazoo-twins` are private and named deliberately, so a
  reader without org access gets a partial `wspace install` rather than a full
  one. Say so where the install is documented instead of letting it fail one
  repo at a time.

### Big Picture board edits

Change board item fields only with `bun run board:edit` (see
[`board`](.agents/skills/board/SKILL.md#edit-an-item)). Never
edit an open item marked Done any other way, not even another field: the board
can close its issue. Mark an item Done by closing its issue, and only when the
issue is ready to close.

### Agent-file classes

Agent-facing files across the family fall under one membership test with four
answers:

1. **Workspace-development skills** — developed here, for here. They live in
   root `.agents/skills/` under bare names, like
   [`board`](.agents/skills/board/SKILL.md), and may couple to harness
   artifacts (`workspace.json`, board IDs). Codex and OpenCode discover this
   path natively. Claude Code does not: `.claude/skills/<name>` is a committed
   symlink to the canonical directory, so there is one source of truth. Fresh
   Windows clones need `core.symlinks=true` (or Developer Mode) for that link to
   materialize.
2. **Shared how-we-build skills** — reusable across repositories, not about one
   product, and not coupled to this harness. Their main copies live in
   [`wstack`](https://github.com/wazootech/wstack) at
   `skills/<name>/SKILL.md`, like
   [`waiting-on`](repos/wstack/skills/waiting-on/SKILL.md), work in any agent,
   and install via `npx skills add wazootech/wstack`. Keep no second copy
   elsewhere.
3. **Packaged product skills** — built for anyone, shipped inside product repos
   at `repos/<product>/skills/<skill>/SKILL.md` and installed via
   `npx skills add <owner>/<repo>@<skill>`. Bare names; origin rides the install
   slug. The 2026-08 collision survey found zero conflicts, but origin is not
   machine-detectable post-install, so residual naming risk stays documented,
   not eliminated.
4. **External forks and vendored copies** — someone else's; excluded from this
   taxonomy entirely (e.g. the memorybench fork, factory-vendored Neon skills).
   Never edit or grade them as if first-party.

Placement outcomes: ambient rules live in AGENTS.md (this constitution for the
family, each repo's manual for repo specifics); procedures live in SKILL.md
files. Mechanical rules: skill files are named `SKILL.md` (exact casing), and a
skill's frontmatter `name:` equals its directory name. Wiki-template payloads
(`repos/wiki-templates/templates/*/AGENTS.md`) — shipped content that doubles as
live instructions in scaffolded sites — must carry their `template-payload`
header.

### Cross-repo changes (read before opening a PR that others depend on)

A green `verify` job means **this repo** is correct. It does not mean the change
is safe to merge, because for every deployed service the deploy-and-verify gates
are gated on
`if: github.event_name == 'push' && github.ref == 'refs/heads/main'`. **The
first time your code reaches a live environment is after it is already merged.**
Treat that as the default hazard for any change with a blast radius beyond one
repo.

Before opening a PR that changes an OpenAPI schema, a published client's types,
a route contract, or a shared identifier:

1. **List the downstream dependents** in the PR body, and state the required
   merge order. Do not leave the ordering to be discovered from red CI.
2. **Say what you could not observe.** "Tests pass" is not observation of a
   deployed system. If you could not run the change against a real environment,
   name the gate that would have caught it and why it was unavailable.
3. **Fast-forward before you conclude anything.** A clone behind `origin/main`
   will confidently report stale state. Run `wspace update`, or
   `git -C repos/<repo> pull --ff-only`, before citing any file as evidence.

Known dependency edges in this family:

- `worlds-api` / `wazoo-api` OpenAPI + contract changes → their own
  `clients/typescript` (`@wazootech/worlds-client` / `@wazootech/client`) →
  `wazoo-console` / `wazoo-cli`. CI regenerates the client in the same pull
  request; downstream repos see the change only after the client publishes.
- `worlds-api` / `wazoo-api` → `wazoo-hermes`, the Hermes Agent plugin. Hermes
  users get a new version only after a Hermes maintainer merges an update to
  [our catalog entry](https://github.com/NousResearch/hermes-agent/blob/main/plugin-catalog/wazoo.yaml).
  When you change a request the plugin sends, keep accepting the old form until
  the catalog lists a plugin version that sends the new one. The plugin's
  [`sync_openapi.py`](https://github.com/wazootech/wazoo-hermes/blob/main/tests/sync_openapi.py)
  lists those operations. Skipping this broke plugin setup in November 2026
  (wazootech/wazoo-hermes#6).
- `sparql-engine` → `worlds-sdk` → `worlds-sqlite` (its `sql-core` holds the
  shared SQL commit) → `worlds-libsql`, `worlds-postgres`, `worlds-cloudflare`;
  `worlds-sdk` → `worlds-indexeddb`. `worlds-api` runs only on
  `worlds-cloudflare`. A storage behavior lands in every backend, not just the
  hosted one: see
  [where a change lands](https://github.com/wazootech/worlds-sdk-ts/blob/main/ARCHITECTURE.md#where-a-change-lands).
- Clients are consumed as **published packages**. A merged client change is not
  available to downstream repos until it is published; a downstream typecheck
  can fail against a stale published version even when both PRs are correct.
- Never hand-edit a generated client or an OpenAPI snapshot. Regenerate; an edit
  is silently overwritten and desynchronizes the contract.

### Feature worktrees

Feature work uses raw Git worktrees. The workspace does not manage their
location or lifecycle. Resolve the workspace root by finding the nearest
ancestor containing `workspace.json`, then create a worktree explicitly:

```powershell
$WORKSPACE_ROOT = (Get-Location).Path
while ($WORKSPACE_ROOT -and -not (Test-Path (Join-Path $WORKSPACE_ROOT "workspace.json"))) {
  $WORKSPACE_ROOT = Split-Path $WORKSPACE_ROOT -Parent
}
$repo = "workspace-cli"
$feature = "my-feature"
$wrk = Join-Path $WORKSPACE_ROOT "worktrees/$repo/$feature"
git -C (Join-Path $WORKSPACE_ROOT "repos/$repo") worktree add $wrk -b $feature
```

Use `git worktree list` for inspection. After a PR merges, clean up with
`wspace sweep --dry-run`, then `wspace sweep` (add `--delete-remote` to drop
`origin/<branch>`). It removes every merged linked worktree workspace-wide and
purges directories that `git worktree remove` cannot, such as long paths on
Windows. Raw `git worktree remove` and `git worktree prune` still work. Keep the
chosen worktree path consistent with the child repository's local instructions.

### Local secrets

- Never edit or commit credentials or `.env` files.
- Store secrets in the approved local vault or secret manager.
- Copy per-repository files manually into the target checkout when needed.

### Agent self-improvement (friction-gated)

File an issue **then and only then** when real work surfaced genuine friction:

- A bug (something is broken or wrong).
- A divergence (behavior does not match the intended/designed/built semantics).
- A genuine QoL gap (the friction measurably cost time or trust during a task).

Never hunt for improvements or file "nice-to-have" tickets. Sequence: finish the
current task first, then at the next natural break check the repo's issues/PRs
for existing effort, and only if a genuine gap remains open one precise issue
with a recommended fix (root cause, expected vs actual, concrete change).

**Per-repo snippet** — child repos may paste this into their own `AGENTS.md`
independently and as-needed (never mass-applied):

> **Agent self-improvement (friction-gated)** — File an issue only when real
> work surfaced a bug, a divergence from intended semantics, or a genuine QoL
> gap that measurably cost time or trust. Never hunt for improvements. Finish
> the current task first, check existing issues, then file one precise issue
> with a recommended fix.

### Worktree isolation (hard boundary)

All feature work must happen in a raw Git worktree. Never create branches or
commit directly inside `repos/<repo>`. If an agent's cwd is inside a child
checkout, it must create and enter a worktree before editing.

### Judgment and escalation

Default to action for in-scope, reversible work. This is the family's merge
rule:

- An agent may merge a pull request when the change is in scope and reversible,
  and merging it neither deploys to production nor publishes a package. The pull
  request's **Merging this** line says which.
- A person merges the rest, unless they ask the agent for that merge. Open the
  pull request, run the gates, and say it is waiting.
- An agent's own charter may be narrower.

Pause and ask when an action is irreversible or high-risk:

- Creating or deleting repositories or manifest entries.
- Force-pushing or resetting a shared branch.
- Spending money or touching secrets.

### Publishing

Packages are on npm as `@wazootech/*`. Merging a new `version` in `package.json`
to `main` publishes it through that repository's `publish.yml`. A merge that
leaves the version alone publishes nothing. There is no tag or GitHub release to
make and no npm token to keep: npm trusts that workflow file by name, so don't
rename it. `wiki` also releases to PyPI and GitHub from the same merge.

A published version can't be replaced, so treat a merge that changes the version
as high-risk: confirm first unless the task explicitly includes publishing. Then
check that the Publish run passed and npm has the version. If only its last job
failed, re-run that job.

The old packages on JSR are archived: their published versions still install, and
they get no new ones. [#85](https://github.com/wazootech/workspace/issues/85) has
the old and new names.

### First publish on npm

A workflow can only publish a package that already exists, so an npm org owner
starts each one, in a real terminal because npm asks for a second factor:

```sh
bun run npm:first-publish <candidate.tgz>...
```

It publishes each `x.y.z-rc.n` file, then lets that repository's `publish.yml`
publish from then on. Do this before merging the pull request that moves the
package, and merge within 2 days, or npm drops the permission. `--dry-run` shows
the commands.

### Code-health standards

Every repo in this family follows these rules, and each repo's `AGENTS.md` links
here for the canonical statement. CI enforces what a tool can check; the rest is
review discipline.

- **Gates.** Format, lint, and typecheck run on every pull request and push to
  `main` and must pass. Strict typing is on. No `any` and no `@ts-ignore`: use
  `unknown` and narrow it, or `@ts-expect-error <reason>`. A lint disable needs
  a reason on the same line.
- **Named types.** Import an existing named type when one fits. Otherwise
  declare a named `interface` or `type`, with a comment on any field whose
  meaning isn't obvious. An inline object type is only for a one-off that no
  other code needs to name. Once its shape appears a second time, make it a
  named type.
- **Doc comments.** In TypeScript and JavaScript, every exported declaration
  has a doc comment that begins with its name, as in Go:
  `/** Config is a repository's merge rules. */`. Review enforces it; no lint
  rule checks it yet.
- **File size.** At most 120 lines of code per file (300 for tests), counting
  neither blank, comment, nor import lines. Generated, vendored, schema,
  snapshot, and fixture files are exempt. The check (`code-health.yml`) fails
  on a new violation; files that predate it are listed there with a ceiling that
  only shrinks. Split a file when you touch it. Function limits worth holding in review: about 40
  lines, complexity 10, nesting 3, four parameters.
- **TODOs.** A `TODO` or `FIXME` links an issue.
- **Supply chain.** Pin third-party workflow actions to a full commit SHA with a
  `# vX.Y.Z` comment, pin toolchains exactly (`.node-version`, and
  `deno-version` where Deno remains),
  and install from the lockfile frozen. Renovate proposes bumps; do not
  hand-edit pins to float. The one exception is Bun: workflows set
  `bun-version: "1.x"` so Bun regressions surface early while it develops (owner
  decision 2026-11-23, wazootech/workspace#50). `bun fmt` and `bun check` need
  Bun 1.4.5 or newer, which `1.x` satisfies.
- **Secrets.** `secret-scan.yml` (gitleaks, pinned and checksummed) runs on
  every pull request. A real finding is fixed and rotated, never allowlisted.
  Only a verified false positive gets an exact-fingerprint `.gitleaksignore`
  line, with no regex allowlists and no rule disables. Never print a flagged
  value.
- **Changes.** Keep pull requests under about 400 changed lines or say why. A
  change to an OpenAPI schema, a client's types, a route contract, or a shared
  identifier lists its downstream dependents, the merge order, and what could
  not be observed (see Cross-repo changes). Coverage floors only rise: raise
  them in the PR that earns it, never lower one without a named exemption.
- **PR bodies.** Follow the
  [org PR template](https://github.com/wazootech/.github/blob/main/.github/PULL_REQUEST_TEMPLATE.md),
  or the repo's own where it has one. `gh pr create --body` skips the template,
  so read it and fill in its sections yourself. Review your own diff and
  description before asking anyone else to.
- **Writing.** Keep anything people read short and clear: issues, pull
  requests, comments, skills, and docs. Follow
  [`kiss`](https://github.com/wazootech/wstack/blob/main/skills/kiss/SKILL.md).
- **Ownership.** Every repo has `.github/CODEOWNERS` and a README with its
  owner, purpose, and the one command that sets up, builds, and tests it.

### Keep this repository simple

This repository is public and was recreated on 2026-10-10 as a single clean
commit. The version it replaced stopped being a harness because it accumulated
files, and the rebuild only worked because nothing carried over. The rules below
exist so that does not happen again.

- **Keep it simple.** This repository is a harness and a pointer. Anything with
  content belongs in the repository that owns it; this one federates checkouts,
  it does not document them.
- **Add only what the harness needs.** There is no fixed file-count ceiling (the
  old twelve-file cap was lifted on 2026-11-23); a small script that checks or
  federates checkouts earns its place. A scratch note, agent transcript,
  runbook, secret inventory, run log, design document, or generated report is
  still not a candidate here and belongs in the repository that owns it.
- **Never add session-shaped material.** Agent transcripts, exported
  conversation logs, captured command output, and environment dumps are
  gitignored for that reason. An unfiltered log is how a private repository
  becomes an unsafe public one.
- **Secret-shaped material goes elsewhere.** Inventories, secret names, which
  service needs which value, and infrastructure runbooks belong in the private
  ops home: `wazootech/memory` for durable records, plus a private repository
  for secrets-adjacent material. A value-free inventory is still the map worth
  stealing.
- **Say only what is true.** If `README.md` claims a control,
  `.github/workflows/` holds it. `secret-scan.yml` exists so the claim about
  scanning is real, and scanning and push protection are enabled on the
  repository as the second line behind CI.
- **Prefer deletion to accumulation.** Edits that shrink the tree are welcome.

Treat any repository meant for publication as public from its first commit, and
scan it for secrets before the push that makes it public.

The predecessor, [`workspace-v1`](https://github.com/wazootech/workspace-v1), is
archived and read-only: history to consult if needed, never a source to copy
back in.

Public repositories in this family carry a `LICENSE` file and allow forking.
