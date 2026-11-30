import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { classify } from "./classify.ts";
import {
  assignedTo,
  comment,
  day,
  head,
  ME,
  moves,
  pr,
  requestOf,
  review,
  reviewed,
  reviewOn,
  said,
} from "./test_builders.ts";
import type { Item } from "./types.ts";

const block = reviewOn("aaa", review(ME, "CHANGES_REQUESTED", 3, "Not yet."));

/** Someone else's pull request that I asked to change. */
const blockedByMe = (patch: Partial<Item> = {}) =>
  pr({
    reviews: reviewed(block),
    latestOpinionatedReviews: reviewed(block),
    ...patch,
  });

test("my change request, no new commit or request, is the author's move", () => {
  deepStrictEqual(moves(blockedByMe(head("aaa", 2))), []);
});

test("even assigned and failing, it is not my Fix or Review", () => {
  const item = blockedByMe({
    ...head("aaa", 2),
    assignees: assignedTo(ME),
    statusCheckRollup: { state: "FAILURE" },
  });
  deepStrictEqual(moves(item), ["Assigned"]);
});

test("an unanswered ask still applies while the author holds the ball", () => {
  const item = blockedByMe({
    ...head("aaa", 2),
    comments: said(comment("sam", "Which loop do you mean?", 4)),
  });
  deepStrictEqual(moves(item), ["Reply"]);
});

test("a push after my change request makes it my Review", () => {
  const ball = classify(blockedByMe(head("bbb", 5)), ME);
  strictEqual(ball?.move, "Review");
  strictEqual(ball.secondary.length, 0);
  strictEqual(ball.who, "sam");
  strictEqual(ball.since, day(5));
});

test("an old commit date does not date the Review before my review", () => {
  strictEqual(classify(blockedByMe(head("bbb", 1)), ME)?.since, day(3));
});

test("a re-request makes it my Review, dated from the request", () => {
  const item = blockedByMe({ ...head("aaa", 2), ...requestOf(ME, 6) });
  const ball = classify(item, ME);
  strictEqual(ball?.move, "Review");
  strictEqual(ball.since, day(6));
});

test("a team re-request makes it my Review", () => {
  deepStrictEqual(moves(blockedByMe(head("aaa", 2)), ME, true), ["Review"]);
});

test("after I write about the new head, it is the author's again", () => {
  const again = reviewOn("bbb", review(ME, "COMMENTED", 6, "Still broken."));
  const item = blockedByMe({
    ...head("bbb", 5),
    reviews: reviewed(block, again),
  });
  deepStrictEqual(moves(item), []);
});

test("my approval ends the re-review", () => {
  const approved = reviewOn("bbb", review(ME, "APPROVED", 6));
  const item = blockedByMe({
    ...head("bbb", 5),
    latestOpinionatedReviews: reviewed(approved),
  });
  deepStrictEqual(moves(item), []);
});

test("a push on a pull request I never blocked asks nothing of me", () => {
  const item = pr({
    ...head("bbb", 5),
    comments: said(comment(ME, "Nice.", 2)),
  });
  deepStrictEqual(moves(item), []);
});
