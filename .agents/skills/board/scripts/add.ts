/** Steps for putting a missing issue on the board before a safe edit. */
import { apply, type BoardIo, type Change } from "./guard.ts";

/** Found is what the board knows about one issue before an add. */
export interface Found {
  /** OPEN or CLOSED. */
  state: string;
  onBoard: boolean;
}

/** Adder puts one issue on the board. All GitHub access comes in here. */
export interface Adder {
  find(): Found;
  /** Adds the issue as a new board item. */
  add(): void;
  /** Waits until the new item can be read, or throws. */
  arrive(): Promise<void>;
}

/** addThenApply adds an open issue that is not on the board, then edits it. */
export async function addThenApply(
  changes: Change[],
  adder: Adder,
  io: BoardIo,
): Promise<string> {
  const found = adder.find();
  if (found.onBoard) return `already on the board; ${await apply(changes, io)}`;
  if (found.state !== "OPEN") {
    throw new Error(
      `refused, nothing changed: only open issues are added, this one is ${found.state}`,
    );
  }
  adder.add();
  await adder.arrive();
  return `added to the board; ${await apply(changes, io)}`;
}
