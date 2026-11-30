---
name: balls
description: Shows what is waiting on a person across open wazootech issues and pull requests — unanswered replies, requested reviews, fixes, and merges — for the authenticated GitHub user or any teammate. Use whenever asked "what balls are in my court?", "what balls are in <name>'s court?", "what's waiting on <name>?", "what am I blocking?", "what is <name> blocking?", or for a daily waiting-on-me rundown.
---

# What is waiting on someone?

Read-only. Never write to GitHub, change notifications, or create a cache file.
Run everything from the workspace root.

## Requirements

- Bun 1.4.5 or newer. The scripts use only `node:` modules, so no install
  step is needed.
- `gh` installed and authenticated (`gh auth status`). The collector reads
  GitHub over the network with your credentials.

## Whose court

"My court" is the authenticated `gh` user: pass no `--user`. For anyone else,
resolve the person to a GitHub login first. Never guess a login from a name.

```sh
gh api orgs/wazootech/members --jq '.[].login'
gh api users/<login> --jq .name
```

If no member matches, or more than one does, ask which login is meant. A login
the asker typed can be passed as-is, member or not.

## Collect

```sh
bun run balls:collect
```

The task executes `.agents/skills/balls/scripts/collect.ts`. Run it; there is no
need to read the scripts. It authenticates with `gh`, searches `org:wazootech`
by default, and prints JSON to stdout. Pass `--user <login>` to look from
someone else's court, and `owner` or `owner/repo` to replace the scope:

```sh
bun run balls:collect wazootech/workspace
bun run balls:collect --user octocat
```

It pages up to 1000 results per search (10 pages of 100) and reports truncation.
Every item is classified by the mechanical table:

| Move   | Signal                                                                                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fix    | Assigned to the user; their change request still stands; their PR has a standing change request, failing required checks, or a conflict                                        |
| Reply  | They are involved (authored, assigned, commented, reviewed, or @mentioned) and someone else asked something they have not answered; an unanswered thread they joined or opened |
| Review | A review is requested from them (including a team they belong to)                                                                                                              |
| Merge  | Their PR is approved, green, unconflicted, with no standing change request                                                                                                     |

Precedence is **Fix > Reply > Review > Merge**; secondary moves are listed.
Closed, merged, archived, and draft pull requests are skipped. Content-based bot
noise (CI, deploy, preview, dependency bumps) is filtered and counted; a bot
reply on a thread they own still counts. A 👍 from the user on the newest
comment or review, or on a review thread's last comment, acknowledges it and
clears that Reply only. Agent-signed comments count as human.

- **Standing verdicts.** Each reviewer's latest approval or change request
  counts, however old. A later approval replaces a change request, a comment
  review does not, and a dismissal removes it.
- **Answers.** Anything the user does after an ask (a comment, review, approval,
  or thread reply) answers it, whatever it says. A review thread is answered in
  that thread, or by a later comment, verdict, or review with text; replying in
  one thread leaves the others open.
- **Mentions** match the whole login in any casing; a longer login or a team
  mention does not count.

The JSON has `user` (whose court), `viewer` (who is authenticated), `scope`,
`searches`, and `meta` (`pages`, `truncated`, `scanned`, `skipped`, `counts`)
alongside `balls`. Each ball carries `key`, `move`, `secondary`, `title`, `url`,
`repo`, `number`, `who`, `since`, and `evidence`; see `scripts/types.ts` for the
full shape. `who` and `since` name the open ask, else the newest news the user
has not answered, else a verdict still standing on their PR.

## Judge

1. Dedupe by `key` if the same item appears in both searches.
2. Read `meta` first: if `truncated` is true, say coverage is partial; report
   `skipped` counts.
3. For each shortlisted ball, fetch the whole thread:

   ```sh
   bun run balls:collect --detail wazootech/workspace#56
   ```

4. Spot-check the classification against the thread. Write **one line per
   item**, keeping the JSON order under three headings: **Ready to merge** (any
   Merge move), **Waiting on the user** (any Reply or Review move), and
   **Everything else**. Each is oldest first. Give the move, link, who is
   waiting, since when, and one short sentence on what they asked. Show the top
   10 overall, then counts for the rest. Drop any false positive from the output
   and say why; if a signal rule is at fault, note it for a code fix rather than
   working around it silently.

When `user` differs from `viewer`, name that person in the third person instead
of "you", and say that the list covers only what the authenticated account can
read. Work in repositories outside that access is invisible.

## Notes

- `.claude/skills/balls` is a symlink to this directory so Claude Code and
  OpenCode/Codex share one source of truth. Fresh Windows clones need
  `core.symlinks=true` (or Developer Mode) for the symlink to materialize.
- Script map: `args.ts` (command line), `collect.ts` (search and shortlist),
  `detail.ts` (whole thread), `classify.ts`, `activity.ts`, and `signals.ts`
  (rules), `order.ts` (shortlist order), `gh.ts` and `query.ts` (GitHub access),
  `types.ts` (JSON shapes), `*_test.ts` and `test_builders.ts` (unit tests).
- The scripts are Node-compatible TypeScript; test them with
  `bun run balls:test`.
