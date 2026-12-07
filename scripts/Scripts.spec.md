# Scripts

Standalone harness scripts: the owner's first publish of a new @wazootech package on npm.

## entrances

- first publish: an org owner runs bun run npm:first-publish to publish release-candidate tarballs and hand publishing to each repository's publish.yml
  handler: npm-first-publish.ts
  trust: operator

## invariants
- only our release candidates: npm:first-publish publishes only a release candidate of a @wazootech package whose repository is in the wazootech organization.
  over: manifests that are ours, and ones changed in exactly one of scope, version, repository or shape
  via: refuses anything that is not our release candidate
  because: an owner's second factor approves whatever the script sends, so a stray tarball could put a package outside our scope on npm or point trusted publishing at someone else's repository
  crossing: operator -> npm
  entrances: first publish
  kinds: deploy
  checklist: graceful-drain dismissed: a one-shot script at an owner's terminal, with no service and no work in flight to drain
  checklist: readiness-evidence dismissed: nothing admits traffic on a readiness surface
  checklist: declared-target-coverage dismissed: the targets are the files the owner names, not a registry; whole batch checked first covers the batch
- never over a different file: npm:first-publish never publishes a version npm already holds from a different file, and skips one it holds from the same file.
  over: a candidate npm does not hold, holds from the same file, and holds from a different file
  via: never publishes over a different file
  because: a version on npm cannot be replaced, so a mismatch means a tampered or rebuilt tarball the owner must look at, never a publish to retry
  crossing: npm-registry -> npm
  entrances: none
  kinds: deploy
  checklist: graceful-drain dismissed: a one-shot script at an owner's terminal, with no service and no work in flight to drain
  checklist: readiness-evidence dismissed: nothing admits traffic on a readiness surface
  checklist: declared-target-coverage dismissed: the targets are the files the owner names, not a registry; whole batch checked first covers the batch
- whole batch checked first: npm:first-publish reads and checks every candidate file before it publishes any.
  over: a batch of three files with the bad one in each position, and a batch with none
  via: one bad file stops the whole batch
  crossing: operator -> npm
  entrances: first publish
  kinds: deploy
  checklist: graceful-drain dismissed: a one-shot script at an owner's terminal, with no service and no work in flight to drain
  checklist: readiness-evidence dismissed: nothing admits traffic on a readiness surface
  checklist: declared-target-coverage declared as whole batch checked first
  because: a bad file found halfway leaves a batch half published, with some packages on npm and their repositories' publishing never handed over
