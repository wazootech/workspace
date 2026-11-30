/** Made-up pull requests shared by the classifier tests. */
import { classify } from "./classify.ts";
import type { Item, ReviewNode } from "./types.ts";

export const ME = "pat";

const person = (login: string) => ({ login, __typename: "User" });
export const day = (d: number) =>
  `2026-11-${String(d).padStart(2, "0")}T00:00:00Z`;

export const comment = (who: string, body: string, d: number) => ({
  author: person(who),
  body,
  createdAt: day(d),
});

export const review = (
  who: string,
  state: string,
  d: number,
  body = "",
): ReviewNode => ({ ...comment(who, body, d), state });

/** A green, mergeable pull request opened by someone else. */
export function pr(patch: Partial<Item> = {}): Item {
  return {
    __typename: "PullRequest",
    number: 1,
    title: "A change",
    url: "https://example.test/pull/1",
    createdAt: day(1),
    updatedAt: day(20),
    closed: false,
    repository: { nameWithOwner: "acme/widgets", isArchived: false },
    author: person("sam"),
    assignees: { nodes: [] },
    comments: { nodes: [] },
    mergeable: "MERGEABLE",
    statusCheckRollup: { state: "SUCCESS" },
    ...patch,
  };
}

export const mine = (patch: Partial<Item> = {}): Item =>
  pr({ author: person(ME), ...patch });

export const moves = (item: Item, user = ME, searchRequested = false) => {
  const ball = classify(item, user, searchRequested);
  return ball ? [ball.move, ...ball.secondary] : [];
};

export const assignedTo = (...logins: string[]) => ({
  nodes: logins.map((login) => ({ login })),
});

/** The head commit, and the day its commit is dated. */
export const head = (oid: string, d: number) => ({
  headRefOid: oid,
  commits: { nodes: [{ commit: { committedDate: day(d) } }] },
});

/** A review made while `oid` was the head. */
export const reviewOn = (oid: string, node: ReviewNode): ReviewNode => ({
  ...node,
  commit: { oid },
});

/** A thread comment sent while `oid` was the head. */
export const noteOn = (oid: string, node: ReturnType<typeof comment>) => ({
  ...node,
  pullRequestReview: { commit: { oid } },
});

/** A review currently requested from this person, last asked on day `d`. */
export const requestOf = (login: string, d: number) => ({
  reviewRequests: { nodes: [{ requestedReviewer: { login } }] },
  requests: {
    nodes: [{ createdAt: day(d), requestedReviewer: { login } }],
  },
});

export const said = (...nodes: ReturnType<typeof comment>[]) => ({ nodes });
export const reviewed = (...nodes: ReviewNode[]) => ({ nodes });

/** One unresolved review thread per list of comments. */
export const inThreads = (...threads: ReturnType<typeof comment>[][]) => ({
  nodes: threads.map((nodes) => ({ isResolved: false, comments: { nodes } })),
});
