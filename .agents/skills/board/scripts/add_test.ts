import { deepStrictEqual, rejects, strictEqual } from "node:assert/strict";
import { test } from "node:test";
import { type Adder, addThenApply, type Found } from "./add.ts";
import { type BoardIo, parseChanges } from "./guard.ts";

/** A board and adder that log each step, in order. */
function setup(found: Found, arrives = true) {
  const log: string[] = [];
  const adder: Adder = {
    find: () => found,
    add: () => void log.push("add"),
    arrive: () => {
      log.push("arrive");
      return arrives ? Promise.resolve() : Promise.reject(new Error("late"));
    },
  };
  const values = (): Record<string, string> =>
    log.includes("write") ? { Priority: "P1" } : {};
  const io: BoardIo = {
    read: () => ({ state: "OPEN", values: values() }),
    prepare: () => () => void log.push("write"),
    settle: () => Promise.resolve(void log.push("settle")),
  };
  return { adder, io, log };
}

const changes = parseChanges(["Priority=P1"]);

test("a missing open issue is added, then edited", async () => {
  const { adder, io, log } = setup({ state: "OPEN", onBoard: false });
  const result = await addThenApply(changes, adder, io);
  strictEqual(
    result,
    "added to the board; Priority: (none) -> P1; state still OPEN",
  );
  deepStrictEqual(log, ["add", "arrive", "write", "settle"]);
});

test("an issue already on the board is only edited", async () => {
  const { adder, io, log } = setup({ state: "OPEN", onBoard: true });
  const result = await addThenApply(changes, adder, io);
  strictEqual(result.startsWith("already on the board; "), true);
  deepStrictEqual(log, ["write", "settle"]);
});

test("a closed issue is never added", async () => {
  const { adder, io, log } = setup({ state: "CLOSED", onBoard: false });
  await rejects(addThenApply(changes, adder, io), /only open issues/);
  deepStrictEqual(log, []);
});

test("an add that never shows up writes no fields", async () => {
  const { adder, io, log } = setup({ state: "OPEN", onBoard: false }, false);
  await rejects(addThenApply(changes, adder, io), /late/);
  deepStrictEqual(log, ["add", "arrive"]);
});
