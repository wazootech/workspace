# Wazoo Technologies workspace guide

This workspace federates Wazoo repositories under `repos/`, listed in
[`workspace.json`](workspace.json).

## Routing

- Read a child repo's `AGENTS.md` or `README.md` before working in it.
- [`brain.wazoo.dev`](https://github.com/wazootech/brain.wazoo.dev) (private)
  records what Wazoo knows and why. GitHub issues, pull requests, and boards hold work state.
- [`wspace`](https://github.com/wazootech/workspace-cli#readme): start every
  session with `wspace update`, so checkouts and `wstack` skills are current,
  then `wspace check --json`. Run the check again at the end. For each DIRTY
  checkout you touched, commit the work, ignore local-only files, or delete
  disposables.
- [`wiki`](https://github.com/wazootech/wiki#readme): wiki CLI usage.

### Skills

When a step below comes up, use its skill from
[`wstack`](https://github.com/wazootech/wstack/tree/main/skills). If your agent
doesn't list the skill, read `repos/wstack/skills/<name>/SKILL.md`.

- Work too big for one pull request, or with open design questions:
  `milestone-align` before writing code, then `milestone-run`. Give a
  recommendation and a reason with each question.
- A question only running code can answer: `try-it-and-see`.
- A new repository: `new-repo`, after asking.
- New or changed tests: `mutate`, run locally and never in CI.
- Several ways to do one thing in a repo: `one-way`.
- Before merging: `mergeable`.
- "What is waiting on a person?": `waiting-on`, scoped to `wazootech`.
- GitHub Project status: `projects`, with owner `wazootech`.

## Where content goes

Each fact has one owner; others link to it. Take the first that applies:

1. Sensitive, a playbook for running the company, company facts, brand or
   positioning: [`brain.wazoo.dev`](https://github.com/wazootech/brain.wazoo.dev) (private).
1. An agent would get it wrong without it: here, or that repo's `AGENTS.md`.
1. A newcomer needs it (roster, charters, onboarding, norms):
   [`company`](https://github.com/wazootech/company).
1. About one product: that product's repository.
1. A post or its calendar, a meeting note, or a lasting decision with a reason:
   `brain.wazoo.dev`.

A pull request that renames or moves something searches the organization for
the old name.

## Core rules

### Worktrees

Never create branches, edit, or commit inside `repos/<repo>`, even if the
repo's own docs don't say so. From the workspace root:

```sh
git -C repos/<repo> fetch
git -C repos/<repo> worktree add "$PWD/worktrees/<repo>/<branch>" -b <branch> origin/main
```

After merge: `wspace sweep --dry-run`, then `wspace sweep`
(`--delete-remote` also drops the remote branch).

### Merging and escalation

Default to action for in-scope, reversible work.

- An agent may merge an in-scope pull request whose gates pass, including one
  that deploys or publishes. Then check the deploy or publish and fix fallout.
- Ask first before: creating or deleting repositories or manifest entries,
  force-pushing or resetting a shared branch, spending money, or touching
  secrets. A pull request that does one of these waits for a person to merge
  it, unless they ask you to.
- An agent's own charter may be narrower.

### Testing (never ask a person to test by hand)

Don't ask anyone to sign in, click through the Console, or try a change on the
live site, and don't write a checklist that does.

- Prove user flows with the
  [console journeys](https://github.com/wazootech/wazoo-console/tree/main/journeys).
  They run the Console and both APIs together, with stand-ins for every outside
  service and no account.
- A flow no journey covers is a missing test. Write it, and link the passing run
  as evidence.
- If something can't be simulated, say what is unproven and what could go wrong,
  then keep going.
- A sign-in is a last resort: one-time setup, an expired credential, or a
  provider's own screen that nothing can stand in for. Say why.

### Cross-repo changes (read before opening a PR that others depend on)

Green CI covers one repo, not production. Before changing an OpenAPI schema,
published client types, a route contract, or a shared identifier:

- List downstream dependents and the merge order in the PR body. Find them in
  the [Dependency Map](https://github.com/wazootech/brain.wazoo.dev/blob/main/wiki/Dependency_Map.md)
  and, for Worlds storage,
  [where a change lands](https://github.com/wazootech/worlds-sdk-ts/blob/main/ARCHITECTURE.md#where-a-change-lands).
- Say what you could not observe, and which gate would have caught it.
- Update the checkout (`wspace update`) before citing its files as evidence.
- A client change reaches consumers only once published.
- Regenerate generated clients and OpenAPI snapshots; never hand-edit them.
- Keep accepting the Hermes plugin's old requests until the
  [catalog entry](https://github.com/NousResearch/hermes-agent/blob/main/plugin-catalog/wazoo.yaml)
  lists a version sending the new ones;
  [`sync_openapi.py`](https://github.com/wazootech/wazoo-hermes/blob/main/tests/sync_openapi.py)
  lists them.

### Publishing

Merging a new `package.json` version to `main` publishes `@wazootech/*` to npm.
Don't rename the publishing workflow (`publish.yml`, or `publish-client-ts.yml`
for API clients): npm trusts it by file name, so there is no token. Published
versions can't be replaced, so check the version before merging and the run
after.

A new package needs one manual publish first, by an npm org owner in a real
terminal: `bun run npm:first-publish <candidate.tgz>...` (`--dry-run` shows the
commands). Run it before merging the PR, and merge within 2 days.

### Code-health standards

CI enforces what it can; review covers the rest. Put a rule a tool can check in
lint or CI, not in prose.

- **Before pushing:** run the checks the repo's `AGENTS.md` lists, usually
  `bun run ci`, and fix what fails.
- **Style:** write each thing the one way the repo already does. Its lint config
  and own style rules come first, then the
  [style guide](https://github.com/wazootech/docs.wazoo.dev/blob/main/contribute/style.mdx),
  which covers docs and TypeScript.
- **Gates:** format, lint, and typecheck pass on every PR and push to `main`.
  Strict typing; no `any` or `@ts-ignore` (use `unknown`, or
  `@ts-expect-error <reason>`). Lint disables give a reason on the same line.
- **Types:** reuse named types. Name a shape once it appears twice, and comment
  non-obvious fields.
- **Doc comments:** every exported TS/JS declaration has one beginning with its
  name.
- **Size:** at most 120 code lines per file, 300 for tests (`code-health.yml`).
  In review, aim for functions of about 40 lines, complexity 10, nesting 3,
  four parameters.
- **TODOs:** link an issue.
- **Supply chain:** pin third-party actions to a commit SHA with a `# vX.Y.Z`
  comment, pin toolchains exactly (except `bun-version: "1.x"`), and install
  from a frozen lockfile. Leave bumps to Renovate.
- **Secrets:** `secret-scan.yml` runs on every PR. Fix and rotate real findings;
  never print them. Only a verified false positive gets an exact-fingerprint
  `.gitleaksignore` line.
- **PRs:** one issue each, in small commits, under about 400 changed lines, or
  say why. Use the
  [org template](https://github.com/wazootech/.github/blob/main/.github/PULL_REQUEST_TEMPLATE.md)
  or the repo's own (`gh pr create --body` skips it). Review your own diff
  first. Coverage floors never drop without a named exemption.
- **Writing:** follow
  [`kiss`](https://github.com/wazootech/wstack/blob/main/skills/kiss/SKILL.md).
  Use ordered lists only when order matters, numbering each item `1.`.
- **Ownership:** every repo has `.github/CODEOWNERS` and a README naming its
  owner, purpose, and one command to set up, build, and test. Public repos carry
  a `LICENSE` and allow forking.

### Friction

When real work surfaces a bug or a gap that cost time, finish the task, then
follow
[`report-friction`](https://github.com/wazootech/wstack/blob/main/skills/report-friction/SKILL.md).
Never hunt for improvements.

## Changing this repository

It is public and only a harness: add what the harness needs, and prefer
deleting.

- No transcripts, logs, command output, secret names, or infrastructure
  runbooks.
- The manifest lists current repositories only; remove archived ones.
- Skills live in [`wstack`](https://github.com/wazootech/wstack), not here.
  Never edit vendored skills.
- A skill file is `SKILL.md`, and its `name:` matches its directory. Wiki
  template `AGENTS.md` files keep their `template-payload` header.
