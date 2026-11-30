import { strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { classify } from "./classify.ts";
import { comment, ME, pr, said } from "./test_builders.ts";
import { mentions } from "./signals.ts";

test("a mention is the whole login, in any casing", () => {
  for (const text of [
    "@pat",
    "cc @Pat",
    "thanks @PAT.",
    "(@pat), @pat: hi",
    "line\n@pat's turn",
  ]) {
    strictEqual(mentions(text, "pat"), true, text);
    strictEqual(mentions(text, "Pat"), true, text);
  }
});

test("longer logins, teams, and addresses are not mentions", () => {
  for (const text of [
    "@patfoo",
    "@pat-foo",
    "@pat_foo",
    "@pat/reviewers",
    "@acme/pat",
    "mail@pat.dev",
    "npm:@scope/@pat",
    "@pat[bot]",
    "pat",
  ]) {
    strictEqual(mentions(text, "pat"), false, text);
  }
});

test("a bot login matches itself", () => {
  strictEqual(mentions("@helper[bot] go", "helper[bot]"), true);
});

const mentioning = (body: string) =>
  classify(pr({ comments: said(comment("bo", body, 2)) }), ME);

test("a longer login or a team does not put a ball in my court", () => {
  strictEqual(mentioning(`cc @${ME}foo`), null);
  strictEqual(mentioning(`cc @${ME}/team`), null);
});

test("a mention in another casing does", () => {
  strictEqual(mentioning(`cc @${ME.toUpperCase()}`)?.move, "Reply");
});
