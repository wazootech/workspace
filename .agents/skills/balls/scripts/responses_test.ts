import { strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { classify } from "./classify.ts";
import {
  comment,
  day,
  inThreads,
  ME,
  mine,
  pr,
  review,
  reviewed,
  said,
} from "./test_builders.ts";

const ask = comment("bo", `@${ME} can you review?`, 2);

test("approving after an ask answers it", () => {
  const approved = review(ME, "APPROVED", 3);
  const item = pr({
    comments: said(ask),
    reviews: reviewed(approved),
    latestOpinionatedReviews: reviewed(approved),
  });
  strictEqual(classify(item, ME), null);
});

test("my approval counts even when it fell off the review page", () => {
  const item = pr({
    comments: said(ask),
    latestOpinionatedReviews: reviewed(review(ME, "APPROVED", 3)),
  });
  strictEqual(classify(item, ME), null);
});

test("an empty review answers an ask", () => {
  const item = pr({
    comments: said(ask),
    reviews: reviewed(review(ME, "COMMENTED", 3)),
  });
  strictEqual(classify(item, ME), null);
});

test("a short reply that looks like CI chatter still answers", () => {
  const item = pr({
    comments: said(
      comment("bo", `@${ME} any update?`, 2),
      comment(ME, "Deployed, fixed.", 3),
    ),
  });
  strictEqual(classify(item, ME), null);
});

test("a thread reply answers an earlier conversation ask", () => {
  const item = pr({
    comments: said(ask),
    reviewThreads: inThreads([
      comment("bo", "Rename?", 1),
      comment(ME, "Done.", 3),
    ]),
  });
  strictEqual(classify(item, ME), null);
});

test("an unsent draft answers nothing", () => {
  const draft = { ...review(ME, "PENDING", 3), submittedAt: null };
  const item = pr({ comments: said(ask), reviews: reviewed(draft) });
  strictEqual(classify(item, ME)?.move, "Reply");
});

test("a review counts from when it was sent, not drafted", () => {
  const late = { ...review(ME, "COMMENTED", 1), submittedAt: day(3) };
  const item = pr({ comments: said(ask), reviews: reviewed(late) });
  strictEqual(classify(item, ME), null);
});

test("an ask after my reply is open, and dated from that ask", () => {
  const item = pr({
    comments: said(
      ask,
      comment(ME, "Looking.", 3),
      comment("bo", "Any progress?", 4),
    ),
  });
  strictEqual(classify(item, ME)?.move, "Reply");
  strictEqual(classify(item, ME)?.since, day(4));
});

test("an answered ask no longer dates or names another move", () => {
  const item = pr({
    assignees: { nodes: [{ login: ME }] },
    comments: said(ask, comment(ME, "Deployed, fixed.", 3)),
  });
  const ball = classify(item, ME);
  strictEqual(ball?.move, "Assigned");
  strictEqual(ball.secondary.length, 0);
  strictEqual(ball.who, "assignment");
  strictEqual(ball.evidence, "");
});

const nit = [comment("bo", "Rename this.", 2)];

test("approving or commenting after a thread comment answers it", () => {
  const approved = pr({
    reviewThreads: inThreads(nit),
    latestOpinionatedReviews: reviewed(review(ME, "APPROVED", 3)),
  });
  strictEqual(classify(approved, ME, false), null);
  const commented = mine({
    reviewThreads: inThreads(nit),
    comments: said(comment(ME, "Deployed, fixed.", 3)),
  });
  strictEqual(classify(commented, ME), null);
});

test("replying in one thread leaves the other threads open", () => {
  const item = mine({
    reviews: reviewed(review(ME, "COMMENTED", 4)),
    reviewThreads: inThreads(nit, [
      comment("cy", "Why?", 3),
      comment(ME, "Because.", 4),
    ]),
  });
  const ball = classify(item, ME);
  strictEqual(ball?.move, "Reply");
  strictEqual(ball.who, "bo");
  strictEqual(ball.since, day(2));
  strictEqual(ball.evidence, "Rename this.");
});

test("a thread reply makes me involved, so a follow-up reaches me", () => {
  const item = pr({
    reviewThreads: inThreads([
      comment(ME, "Why?", 2),
      comment("sam", "Because.", 3),
    ]),
  });
  strictEqual(classify(item, ME)?.who, "sam");
});
