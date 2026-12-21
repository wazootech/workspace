/**
 * Edits one item on one open organization project, refusing edits that can
 * close its issue. The project is named with --project <number>.
 */
import process from "node:process";
import { addThenApply } from "./add.ts";
import { ghAdder } from "./add_io.ts";
import { takeProject } from "./args.ts";
import { ghBoard, openProject } from "./board_io.ts";
import { apply, parseChanges } from "./guard.ts";

const USAGE =
  "usage: edit.ts --project <number> [--add] <repo>#<number> Field=Value [Field=...]";

let target: string | undefined;
try {
  const { project, rest } = takeProject(process.argv.slice(2));
  const adding = rest.includes("--add");
  const [first, ...changes] = rest.filter((arg) => arg !== "--add");
  target = first;
  if (project === null) throw new Error(`name the project. ${USAGE}`);
  if (!target) throw new Error(USAGE);
  const parsed = parseChanges(changes);
  const chosen = openProject(project);
  const io = ghBoard(target, chosen);
  const result = adding
    ? await addThenApply(parsed, ghAdder(target, chosen), io)
    : await apply(parsed, io);
  console.log(`project ${project} ${target}: ${result}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`${target ?? "edit"}: ${message}`);
  process.exitCode = 1;
}
