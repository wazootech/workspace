/** Mechanical pass over the issue table. The model does the final judgment. */
import {
  involved,
  newestFirst,
  threadAsks,
  unanswered,
  verdicts,
} from "./activity.ts";
import { descriptionAsk } from "./description.ts";
import { backWithReviewer, handedBack, handoff } from "./handback.ts";
import { acknowledged, needsReply, requestedBy } from "./signals.ts";
import { MOVES } from "./types.ts";
import type { Ball, Item, Move } from "./types.ts";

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

  const isPr = item.__typename === "PullRequest";
  const userAuthored = item.author?.login === user;
  const assigned = item.assignees.nodes.some((a) => a.login === user);
  const standing = newestFirst(verdicts(item));
  const others = standing.filter((v) => v.author !== user);
  const blockers = others.filter((v) => v.state === "CHANGES_REQUESTED");
  // Change requests the pull request itself still has to answer.
  const holding = blockers.filter((v) => !backWithReviewer(item, v));
  const myBlock = standing.find(
    (v) => v.author === user && v.state === "CHANGES_REQUESTED",
  );
  // The user's own change request, once it is theirs to look at again.
  const reReview =
    isPr && !userAuthored && myBlock && backWithReviewer(item, myBlock)
      ? handoff(item, user, myBlock)
      : undefined;
  // Their pull request to move: authored, or assigned and not as its blocker.
  const theirs = isPr && (userAuthored || (assigned && !myBlock));

  const open = unanswered(item, user).filter((a) => {
    // Comments have no state; only review asks can be handed back.
    if (!theirs || a.state === undefined) return true;
    const pushedPast =
      a.state === "CHANGES_REQUESTED" &&
      !holding.some((v) => v.author === a.author);
    return !pushedPast && !handedBack(item, a);
  });
  // Only the newest message counts: a thumbs-up on it clears the older ones.
  const newest = open[0];
  const seen = newest !== undefined && acknowledged(newest.thumbs, user);
  const lastAsk =
    newest !== undefined &&
    !seen &&
    (newest.state === "CHANGES_REQUESTED" || needsReply(newest.body, user))
      ? [newest]
      : [];
  const asks = newestFirst([
    ...lastAsk,
    ...threadAsks(item, user, asked).filter(
      (a) => !(theirs && handedBack(item, a)),
    ),
    // A requested review already answers for a mention in the description.
    ...(seen || asked ? [] : descriptionAsk(item, user)),
  ]);

  const state = item.statusCheckRollup?.state;
  const failing = state === "FAILURE" || state === "ERROR";
  const conflict = item.mergeable === "CONFLICTING";
  // No rollup means no checks; unknown mergeability is never green.
  const green =
    item.mergeable === "MERGEABLE" &&
    (!item.statusCheckRollup || state === "SUCCESS");

  const owed: Record<Move, boolean> = {
    Fix: theirs && (holding.length > 0 || failing || conflict),
    Reply: asks.length > 0,
    Review: isPr && !userAuthored && (asked || reReview !== undefined),
    Merge:
      isPr &&
      userAuthored &&
      others.some((v) => v.state === "APPROVED") &&
      blockers.length === 0 &&
      green,
    Assigned: assigned,
  };
  const moves = MOVES.filter((m) => owed[m]);
  if (moves.length === 0) return null;

  // An open ask, else other news, a standing verdict, or a returned review.
  const waiting =
    asks[0] ??
    open.find((a) => !acknowledged(a.thumbs, user)) ??
    (userAuthored ? (holding[0] ?? others[0]) : undefined) ??
    reReview;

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
