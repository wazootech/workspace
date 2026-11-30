import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { classify } from "./classify.ts";
import {
  comment,
  day,
  ME,
  mine,
  pr,
  review,
  reviewed,
  said,
} from "./test_builders.ts";
import type { Item } from "./types.ts";

const moves = (item: Item, asked = false) => {
  const ball = classify(item, ME, asked);
  return ball ? [ball.move, ...ball.secondary] : [];
};

const blocked = review("bo", "CHANGES_REQUESTED", 2, "Can you fix it?");

test("a later approval replaces the reviewer's change request", () => {
  const approved = review("bo", "APPROVED", 3);
  const item = mine({
    reviews: reviewed(blocked, approved),
    latestOpinionatedReviews: reviewed(approved),
  });
  deepStrictEqual(moves(item), ["Merge"]);
  strictEqual(classify(item, ME)?.who, "bo");
  strictEqual(classify(item, ME)?.since, day(3));
});

test("a dismissed change request no longer asks for anything", () => {
  const item = mine({
    reviews: reviewed({ ...blocked, state: "DISMISSED" }),
    latestOpinionatedReviews: reviewed(),
  });
  deepStrictEqual(moves(item), []);
});

test("a later comment review does not replace a change request", () => {
  const item = mine({
    reviews: reviewed(blocked, review("bo", "COMMENTED", 3, "One more note.")),
    latestOpinionatedReviews: reviewed(blocked),
  });
  deepStrictEqual(moves(item), ["Fix"]);
});

test("a change request older than the review page still blocks", () => {
  const item = mine({
    reviews: reviewed(
      ...[3, 4, 5, 6, 7].map((d) => review("cy", "COMMENTED", d)),
    ),
    latestOpinionatedReviews: reviewed(blocked),
  });
  deepStrictEqual(moves(item), ["Fix"]);
  strictEqual(classify(item, ME)?.who, "bo");
});

test("one approval does not lift another reviewer's change request", () => {
  const item = mine({
    latestOpinionatedReviews: reviewed(blocked, review("cy", "APPROVED", 3)),
  });
  deepStrictEqual(moves(item), ["Fix"]);
  strictEqual(classify(item, ME)?.who, "bo");
});

test("replying keeps a standing change request, and names its author", () => {
  const item = mine({
    comments: said(comment(ME, "Will do.", 3)),
    reviews: reviewed(blocked),
    latestOpinionatedReviews: reviewed(blocked),
  });
  deepStrictEqual(moves(item), ["Fix"]);
  strictEqual(classify(item, ME)?.since, day(2));
});

test("my own approval replaces my change request", () => {
  const mineBlocked = review(ME, "CHANGES_REQUESTED", 2, "Not yet.");
  const approved = review(ME, "APPROVED", 3);
  const item = pr({
    reviews: reviewed(mineBlocked, approved),
    latestOpinionatedReviews: reviewed(approved),
  });
  deepStrictEqual(moves(item), []);
});
