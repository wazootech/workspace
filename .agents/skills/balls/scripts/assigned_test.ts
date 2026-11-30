import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { classify } from "./classify.ts";
import {
  assignedTo,
  comment,
  ME,
  mine,
  moves,
  pr,
  review,
  reviewed,
  said,
} from "./test_builders.ts";

const assigned = { assignees: assignedTo(ME) };
const failing = { statusCheckRollup: { state: "FAILURE" } };

test("a healthy assigned pull request is only Assigned", () => {
  const ball = classify(pr(assigned), ME);
  strictEqual(ball?.move, "Assigned");
  strictEqual(ball.who, "assignment");
});

test("my own pull request with nothing wrong is only Assigned", () => {
  deepStrictEqual(moves(mine(assigned)), ["Assigned"]);
});

test("an assigned pull request with failing checks is Fix", () => {
  deepStrictEqual(moves(pr({ ...assigned, ...failing })), ["Fix", "Assigned"]);
});

test("an assigned pull request with a conflict is Fix", () => {
  const item = pr({ ...assigned, mergeable: "CONFLICTING" });
  deepStrictEqual(moves(item), ["Fix", "Assigned"]);
});

test("an assigned pull request with a change request is Fix", () => {
  const blocked = review("bo", "CHANGES_REQUESTED", 2);
  const item = pr({
    ...assigned,
    latestOpinionatedReviews: reviewed(blocked),
  });
  deepStrictEqual(moves(item), ["Fix", "Assigned"]);
});

test("failing checks on an unassigned pull request by someone else", () => {
  const item = pr({ ...failing, comments: said(comment(ME, "Nice.", 2)) });
  deepStrictEqual(moves(item), []);
});

test("an assigned issue with an open ask is Reply, then Assigned", () => {
  const item = pr({
    __typename: "Issue",
    ...assigned,
    comments: said(comment("bo", "Any progress?", 2)),
  });
  deepStrictEqual(moves(item), ["Reply", "Assigned"]);
});

test("an approved assigned pull request of mine is Merge first", () => {
  const item = mine({
    ...assigned,
    latestOpinionatedReviews: reviewed(review("bo", "APPROVED", 2)),
  });
  deepStrictEqual(moves(item), ["Merge", "Assigned"]);
});
