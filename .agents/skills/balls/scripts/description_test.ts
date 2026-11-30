import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { classify } from "./classify.ts";
import { comment, day, ME, mine, moves, pr, said } from "./test_builders.ts";
import type { Item } from "./types.ts";

const tagged = (patch: Partial<Item> = {}) =>
  pr({ body: `@${ME} can you decide on this?`, ...patch });

const thumbs = { nodes: [{ user: { login: ME } }] };

test("a mention in a description is Reply, dated from the opening", () => {
  const ball = classify(tagged(), ME);
  strictEqual(ball?.move, "Reply");
  strictEqual(ball.who, "sam");
  strictEqual(ball.since, day(1));
});

test("an issue description counts, even when short and noise-like", () => {
  const item = tagged({ __typename: "Issue", body: `@${ME} deploy` });
  deepStrictEqual(moves(item), ["Reply"]);
});

test("a later unrelated comment does not hide the description", () => {
  const item = tagged({ comments: said(comment("cy", "Same here.", 2)) });
  strictEqual(classify(item, ME)?.who, "sam");
});

test("anything I do afterwards answers the description", () => {
  const item = tagged({ comments: said(comment(ME, "Yes.", 2)) });
  deepStrictEqual(moves(item), []);
});

test("my thumbs-up on the description answers it", () => {
  deepStrictEqual(moves(tagged({ thumbs })), []);
});

test("someone else's thumbs-up does not", () => {
  const other = { nodes: [{ user: { login: "cy" } }] };
  deepStrictEqual(moves(tagged({ thumbs: other })), ["Reply"]);
});

test("a thumbs-up on the newest comment clears it too", () => {
  const seen = { ...comment("cy", "Heads up.", 2), thumbs };
  deepStrictEqual(moves(tagged({ comments: said(seen) })), []);
});

test("a question that names nobody is not mine", () => {
  const item = pr({
    __typename: "Issue",
    body: "Should we do this?",
    assignees: { nodes: [{ login: ME }] },
  });
  deepStrictEqual(moves(item), ["Assigned"]);
});

test("my own description asks me nothing", () => {
  deepStrictEqual(moves(mine({ body: `Note to @${ME}?` })), []);
});

test("a requested review already covers its description mention", () => {
  deepStrictEqual(moves(tagged(), ME, true), ["Review"]);
});

test("a thumbs-up on the fetched thread tail acknowledges it", () => {
  const thread = (tail: Item["thumbs"]) =>
    mine({
      reviewThreads: {
        nodes: [
          {
            isResolved: false,
            comments: { nodes: [comment("bo", "Rename?", 2)] },
            tail: { nodes: [{ thumbs: tail }] },
          },
        ],
      },
    });
  deepStrictEqual(moves(thread(undefined)), ["Reply"]);
  deepStrictEqual(moves(thread(thumbs)), []);
});
