# Wazoo workspace harness

Canonical launchpoint for local Wazoo development. Each child directory under
`repos/` is an independent Git repository listed in `workspace.json`. Not a
monorepo. No Git submodules.

The workspace root is the canonical checkout of this harness. Child repositories
under `repos/` are independent project checkouts managed by the manifest.

Workspace management tasks delegate to the published
[`@wazootech/workspace`](https://www.npmjs.com/package/@wazootech/workspace) package.

## Install

`bun install` is enough for the commands below. To use `wspace` anywhere, install
it with one of these:

```sh
npm install -g @wazootech/workspace
bun add -g @wazootech/workspace
deno install -g -A --name wspace npm:@wazootech/workspace
```

Use the full package name: `wspace` on npm is someone else's package.

On Windows, run `bun install --os '*'` instead. `@posthog/coherence` lists only
macOS and Linux, so a plain install skips it.

Coherence checks the specs (`*.spec.md`) against the code. Nothing runs it on
its own: no hooks, no CI job. Run it when a change touches what a spec covers:

```sh
bunx coherence spec --check
bunx coherence run
```

## Commands

```sh
bun install
bun run workspace:validate
bun run workspace:check
bun run workspace:install
bun run workspace:update
```

`wspace init` scaffolds a brand-new workspace in an empty directory;
`workspace:install` clones the repositories listed in `workspace.json`. Some of them are private, so without organization access the install is
partial.

## Security

Do not commit agent session transcripts, exported conversation logs, local
configuration, credentials, or command output that may contain secrets. Store
local credentials in your approved local secrets manager. For per-repository
manual setup, copy files into the target checkout without committing them.

Pull requests and pushes are checked by the Secret scan workflow. A clean scan
helps prevent new leaks; it does not remove secrets already present in Git
history. If a credential is exposed, revoke or rotate it first, then remove the
sensitive files from every reachable Git ref and coordinate a force-push with
all repository users.
