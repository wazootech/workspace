# Wazoo workspace harness

Local Wazoo development starts here. This is not a monorepo and has no Git
submodules: each directory under `repos/` is its own repository, listed in
`workspace.json` and managed with
[`@wazootech/workspace`](https://npmx.dev/package/@wazootech/workspace).

## Install

Install `wspace` with one of these:

```sh
npm install -g @wazootech/workspace
bun add -g @wazootech/workspace
deno install -g -A --name wspace npm:@wazootech/workspace
```

Use the full package name: `wspace` on npm is someone else's package.

## Commands

```sh
wspace install   # clone the repositories in workspace.json
wspace update    # update the checkouts
wspace check     # report their state
```

Some repositories are private, so without organization access the install is
partial. To work on the harness itself, run `bun install`, then `bun run ci`.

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
