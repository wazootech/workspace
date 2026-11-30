import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { classify } from "./classify.ts";
import {
  day,
  head,
  ME,
  mine,
  moves,
  requestOf,
  review,
  reviewed,
  reviewOn,
} from "./test_builders.ts";
import type { ReviewNode } from "./types.ts";

const blocked = reviewOn(
  "aaa",
  review("bo", "CHANGES_REQUESTED", 3, "Please fix the loop."),
);

const after = (patch = {}, ...later: ReviewNode[]) =>
  mine({
    reviews: reviewed(blocked, ...later),
    latestOpinionatedReviews: reviewed(blocked),
    ...patch,
  });

test("a change request on the current head is the author's Fix", () => {
  deepStrictEqual(moves(after(head("aaa", 2))), ["Fix", "Reply"]);
});

test("a push after the review ends the author's Fix and its ask", () => {
  deepStrictEqual(moves(after(head("bbb", 4))), []);
});

test("a force push or an old commit date still counts as a push", () => {
  deepStrictEqual(moves(after(head("bbb", 1))), []);
});

test("without the reviewed commit, the head date decides", () => {
  const unknown = { ...blocked, commit: null };
  const dated = (d: number) =>
    mine({
      ...head("bbb", d),
      latestOpinionatedReviews: reviewed(unknown),
    });
  deepStrictEqual(moves(dated(2)), ["Fix"]);
  deepStrictEqual(moves(dated(4)), []);
});

test("a re-request without a push also hands the change request back", () => {
  const item = after({ ...head("aaa", 2), ...requestOf("bo", 4) });
  deepStrictEqual(moves(item), []);
  deepStrictEqual(moves(item, "bo"), ["Review"]);
});

test("a reviewer who wrote about the new head returns it to the author", () => {
  const again = reviewOn("bbb", review("bo", "COMMENTED", 5, "Still broken."));
  const ball = classify(after(head("bbb", 4), again), ME);
  strictEqual(ball?.move, "Fix");
  strictEqual(ball.since, day(5));
});

test("an empty review on the new head, as a thread reply makes, does not", () => {
  const empty = reviewOn("bbb", review("bo", "COMMENTED", 5));
  deepStrictEqual(moves(after(head("bbb", 4), empty)), []);
});

test("a push does not clear another reviewer's newer change request", () => {
  const newer = reviewOn("bbb", review("cy", "CHANGES_REQUESTED", 5));
  const item = mine({
    ...head("bbb", 4),
    latestOpinionatedReviews: reviewed(blocked, newer),
  });
  const ball = classify(item, ME);
  strictEqual(ball?.move, "Fix");
  strictEqual(ball.who, "cy");
});

test("a pushed-past change request still blocks Merge", () => {
  const item = mine({
    ...head("bbb", 4),
    latestOpinionatedReviews: reviewed(blocked, review("cy", "APPROVED", 5)),
  });
  deepStrictEqual(moves(item), []);
});

test("a conflict or failing check stays the author's Fix after a push", () => {
  const item = after({ ...head("bbb", 4), mergeable: "CONFLICTING" });
  deepStrictEqual(moves(item), ["Fix"]);
});
