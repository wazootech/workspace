/** Who did what, and which of it the user has not answered yet. */
import { acknowledged, isNoise, mentions } from "./signals.ts";
import type { CommentNode, Item, ReviewNode, Thumbs } from "./types.ts";

export interface Activity {
  author: string;
  body: string;
  createdAt: string;
  state?: string;
  thumbs?: Thumbs;
  /** The head a review or thread comment was made on. */
  commit?: string;
}

// An unsent draft is visible to its author only, and answers nobody. A message
// drafted earlier counts from when it was sent.
function sent(nodes: (CommentNode | ReviewNode)[]): Activity[] {
  return nodes
    .filter((n) => n.state !== "PENDING")
    .map((n) => ({
      author: n.author?.login ?? "unknown",
      body: n.body,
      createdAt: n.submittedAt ?? n.publishedAt ?? n.createdAt,
      state: n.state,
      thumbs: n.thumbs,
      commit: n.commit?.oid ?? n.pullRequestReview?.commit?.oid,
    }));
}

export function newestFirst(list: Activity[]): Activity[] {
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Each reviewer's standing verdict. GitHub works it out over every review, so
 * the page cap on `reviews` cannot hide or revive one: a later approval replaces
 * a change request, a comment review does not, and a dismissal removes it.
 */
export function verdicts(item: Item): Activity[] {
  return sent(item.latestOpinionatedReviews?.nodes ?? []).filter(
    (r) => r.state === "APPROVED" || r.state === "CHANGES_REQUESTED",
  );
}

/** Conversation comments and reviews, outside review threads. */
function conversation(item: Item): Activity[] {
  return sent([
    ...(item.comments?.nodes ?? []),
    ...(item.reviews?.nodes ?? []),
  ]);
}

function threads(item: Item) {
  return (item.reviewThreads?.nodes ?? []).map((t) => {
    // The query fetches reactions for the last comment only.
    const thumbs = t.tail?.nodes[0]?.thumbs;
    const last = t.comments.nodes.length - 1;
    const nodes = t.comments.nodes.map((c, i) =>
      i === last ? { thumbs, ...c } : c,
    );
    return { isResolved: t.isResolved, comments: sent(nodes) };
  });
}

/** Everything this user did that the query returned, whatever it says. */
export function actionsBy(item: Item, user: string): Activity[] {
  return [
    ...conversation(item),
    ...verdicts(item),
    ...threads(item).flatMap((t) => t.comments),
  ].filter((a) => a.author === user);
}

const latest = (list: Activity[]) => newestFirst(list)[0]?.createdAt ?? "";

export function involved(item: Item, user: string, asked: boolean): boolean {
  const said = conversation(item).filter((a) => !isNoise(a.body));
  return (
    item.author?.login === user ||
    item.assignees.nodes.some((a) => a.login === user) ||
    asked ||
    actionsBy(item, user).length > 0 ||
    [item.title, item.body ?? "", ...said.map((a) => a.body)].some((t) =>
      mentions(t, user),
    )
  );
}

/**
 * What others said since the user last did anything here, newest first. Change
 * requests that no longer stand and dismissed reviews are gone, and so are
 * approvals: a standing one is read from `verdicts`.
 */
export function unanswered(item: Item, user: string): Activity[] {
  const since = latest(actionsBy(item, user));
  const blocking = new Set(
    verdicts(item)
      .filter((v) => v.state === "CHANGES_REQUESTED")
      .map((v) => v.author),
  );
  return newestFirst(
    conversation(item).filter(
      (a) =>
        a.author !== user &&
        a.createdAt > since &&
        !isNoise(a.body) &&
        a.state !== "APPROVED" &&
        a.state !== "DISMISSED" &&
        (a.state !== "CHANGES_REQUESTED" || blocking.has(a.author)),
    ),
  );
}

/**
 * Last comments of unresolved threads that still wait on the user. A later
 * comment or verdict answers them. An empty comment review does not: that is how
 * GitHub records a reply in some other thread.
 */
export function threadAsks(
  item: Item,
  user: string,
  asked: boolean,
): Activity[] {
  const answered = latest(
    [...conversation(item), ...verdicts(item)].filter(
      (a) =>
        a.author === user && !(a.state === "COMMENTED" && a.body.trim() === ""),
    ),
  );
  return threads(item).flatMap(({ isResolved, comments }) => {
    const tail = comments.at(-1);
    if (isResolved || tail === undefined || tail.author === user) return [];
    const theirs =
      comments.some((c) => c.author === user) ||
      item.author?.login === user ||
      asked;
    const waiting =
      theirs && tail.createdAt > answered && !acknowledged(tail.thumbs, user);
    return waiting ? [tail] : [];
  });
}
