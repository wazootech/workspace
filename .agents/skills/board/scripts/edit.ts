/** Edits one board item, refusing edits that can close its issue. */
import { addThenApply } from "./add.ts";
import { ghAdder } from "./add_io.ts";
import { ghBoard } from "./board_io.ts";
import { apply, parseChanges } from "./guard.ts";

const args = process.argv.slice(2);
const adding = args.includes("--add");
const [target, ...changes] = args.filter((arg) => arg !== "--add");

try {
  if (!target) {
    throw new Error(
      "usage: edit.ts [--add] <repo>#<number> Field=Value [Field=...]",
    );
  }
  const parsed = parseChanges(changes);
  const io = ghBoard(target);
  const result = adding
    ? await addThenApply(parsed, ghAdder(target), io)
    : await apply(parsed, io);
  console.log(`${target}: ${result}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`${target ?? "edit"}: ${message}`);
  process.exitCode = 1;
}
