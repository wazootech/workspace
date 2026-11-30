/** Mechanical pass over the issue table. The model does the final judgment. */
import {
  involved,
  newestFirst,
  threadAsks,
  unanswered,
  verdicts,
} from "./activity.ts";
import { acknowledged, needsReply, requestedBy } from "./signals.ts";
import { MOVES } from "./types.ts";
import type { Ball, Item } from "./types.ts";

// Short enough to skim a shortlist, long enough to see what was asked.
const EVIDENCE_CHARS = 200;

export function classify(
  item: Item,
  user: string,
  searchRequested = false,
): Ball | null {
  if (
    item.closed ||
    item.merged === true ||
    item.isDraft === true ||
    item.repository.isArchived
  ) {
    return null;
  }
  const asked = searchRequested || requestedBy(item, user);
  if (!involved(item, user, asked)) return null;
  const open = unanswered(item, user);
  // Only the newest message counts: a thumbs-up on it clears the older ones.
  const newest = open[0];
  const standing = newestFirst(verdicts(item));
  const others = standing.filter((v) => v.author !== user);

  const isPr = item.__typename === "PullRequest";
  const assigned = item.assignees.nodes.some((a) => a.login === user);
  const blocker = others.find((v) => v.state === "CHANGES_REQUESTED");
  const changes = blocker !== undefined;
  const theirChanges = standing.some(
    (v) => v.author === user && v.state === "CHANGES_REQUESTED",
  );
  const approvals = others.some((v) => v.state === "APPROVED");
  const state = item.statusCheckRollup?.state ?? "";
  const failing = state === "FAILURE" || state === "ERROR";
  const conflict = item.mergeable === "CONFLICTING";
  const green = state === "SUCCESS" && item.mergeable === "MERGEABLE";
  const userAuthored = item.author?.login === user;

  const fix =
    assigned ||
    (isPr &&
      ((userAuthored && (changes || failing || conflict)) || theirChanges));
  const lastAsk =
    newest !== undefined &&
    !acknowledged(newest.thumbs, user) &&
    (newest.state === "CHANGES_REQUESTED" || needsReply(newest.body, user))
      ? [newest]
      : [];
  const asks = newestFirst([...lastAsk, ...threadAsks(item, user, asked)]);
  const reply = asks.length > 0;
  const review = isPr && asked && !userAuthored;
  const merge = isPr && userAuthored && approvals && !changes && green;

  const moves = MOVES.filter(
    (m) =>
      (m === "Fix" && fix) ||
      (m === "Reply" && reply) ||
      (m === "Review" && review) ||
      (m === "Merge" && merge),
  );
  if (moves.length === 0) return null;

  // An open ask, else other news, else a verdict still standing on their PR.
  const waiting =
    asks[0] ??
    open.find((a) => !acknowledged(a.thumbs, user)) ??
    (userAuthored ? (blocker ?? others[0]) : undefined);

  return {
    key: `${item.repository.nameWithOwner}#${item.number}`,
    kind: isPr ? "pr" : "issue",
    move: moves[0],
    secondary: moves.slice(1),
    title: item.title,
    url: item.url,
    repo: item.repository.nameWithOwner,
    number: item.number,
    who:
      waiting?.author ??
      (assigned ? "assignment" : asked ? "review request" : user),
    since: waiting?.createdAt ?? item.updatedAt,
    evidence: (waiting?.body ?? "")
      .replace(/\s+/g, " ")
      .slice(0, EVIDENCE_CHARS),
  };
}
