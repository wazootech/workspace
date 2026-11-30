import { deepStrictEqual } from "node:assert/strict";
import { test } from "node:test";
import { mine, moves, review, reviewed } from "./test_builders.ts";
import type { Item } from "./types.ts";

const approved = (patch: Partial<Item>) =>
  mine({
    latestOpinionatedReviews: reviewed(review("bo", "APPROVED", 2)),
    ...patch,
  });

test("approved and mergeable with no checks is Merge", () => {
  deepStrictEqual(moves(approved({ statusCheckRollup: null })), ["Merge"]);
});

test("unknown mergeability is not Merge, even with no checks", () => {
  const item = approved({ statusCheckRollup: null, mergeable: "UNKNOWN" });
  deepStrictEqual(moves(item), []);
});

test("pending or expected checks are not Merge", () => {
  for (const state of ["PENDING", "EXPECTED"]) {
    deepStrictEqual(moves(approved({ statusCheckRollup: { state } })), []);
  }
});

test("an unapproved pull request with no checks is not Merge", () => {
  deepStrictEqual(moves(mine({ statusCheckRollup: null })), []);
});
