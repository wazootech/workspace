import { deepStrictEqual } from "node:assert/strict";
import { test } from "node:test";
import {
  comment,
  head,
  inThreads,
  mine,
  moves,
  noteOn,
  pr,
  requestOf,
  review,
  reviewed,
  reviewOn,
} from "./test_builders.ts";
import type { Item } from "./types.ts";

const nit = noteOn("aaa", comment("bo", "Rename this?", 3));

const threaded = (...patches: Partial<Item>[]) =>
  mine(Object.assign({ reviewThreads: inThreads([nit]) }, ...patches));

test("a push plus a re-request answers that reviewer's thread", () => {
  const item = threaded(head("bbb", 4), requestOf("bo", 5));
  deepStrictEqual(moves(item), []);
});

test("the whole live shape: blocked, replied, pushed, asked again", () => {
  const block = reviewOn("aaa", review("bo", "CHANGES_REQUESTED", 3));
  const item = threaded(head("bbb", 4), requestOf("bo", 5), {
    reviews: reviewed(block),
    latestOpinionatedReviews: reviewed(block),
  });
  deepStrictEqual(moves(item), []);
  deepStrictEqual(moves(item, "bo"), ["Review"]);
});

test("a thread with neither a push nor a re-request stays Reply", () => {
  deepStrictEqual(moves(threaded(head("aaa", 2))), ["Reply"]);
});

test("a push alone leaves the thread Reply", () => {
  deepStrictEqual(moves(threaded(head("bbb", 4))), ["Reply"]);
});

test("a re-request alone leaves the thread Reply", () => {
  const item = threaded(head("aaa", 2), requestOf("bo", 5));
  deepStrictEqual(moves(item), ["Reply"]);
});

test("a comment made after the re-request stays Reply", () => {
  const late = noteOn("bbb", comment("bo", "And this one?", 6));
  const item = threaded(head("bbb", 4), requestOf("bo", 5), {
    reviewThreads: inThreads([late]),
  });
  deepStrictEqual(moves(item), ["Reply"]);
});

test("a comment made on the new head stays Reply", () => {
  const fresh = noteOn("bbb", comment("bo", "Why this?", 4));
  const item = threaded(head("bbb", 4), requestOf("bo", 5), {
    reviewThreads: inThreads([fresh]),
  });
  deepStrictEqual(moves(item), ["Reply"]);
});

test("another person's thread is not answered by asking bo again", () => {
  const other = noteOn("aaa", comment("cy", "What about tests?", 3));
  const item = threaded(head("bbb", 4), requestOf("bo", 5), {
    reviewThreads: inThreads([nit], [other]),
  });
  deepStrictEqual(moves(item), ["Reply"]);
});

test("a review comment's ask is handed back the same way", () => {
  const note = reviewOn("aaa", review("bo", "COMMENTED", 3, "Why a loop?"));
  const base = { reviews: reviewed(note), reviewThreads: inThreads() };
  deepStrictEqual(moves(threaded(base, head("bbb", 4))), ["Reply"]);
  const back = threaded(base, head("bbb", 4), requestOf("bo", 5));
  deepStrictEqual(moves(back), []);
});

test("a bystander's own thread is untouched by the author's re-request", () => {
  const item = pr({
    ...head("bbb", 4),
    ...requestOf("bo", 5),
    reviewThreads: inThreads([comment("pat", "Why?", 2), nit]),
  });
  deepStrictEqual(moves(item), ["Reply"]);
});
