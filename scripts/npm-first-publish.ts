/**
 * The owner's part of putting a new package on npm. A workflow can only publish
 * a package that already exists, so for each release candidate this publishes
 * it, then lets the repository's `publish.yml` publish from then on.
 *
 * Run it in a real terminal, because npm asks for a second factor:
 *
 *   bun run npm:first-publish [--dry-run] <candidate.tgz>...
 *
 * It is safe to run again: a candidate that is already on npm is skipped.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { setTimeout as sleep } from "node:timers/promises";
import {
  type Candidate,
  integrity,
  publishedIntegrity,
  readCandidate,
} from "./npm-candidate.ts";

// `npm trust` needs npm 11.15 or newer, which may not be the installed one.
const NPM_WITH_TRUST = "npm@11.21.3";

const dryRun = process.argv.includes("--dry-run");
const files = process.argv.slice(2).filter((arg) => arg !== "--dry-run");

async function ask(question: string): Promise<string> {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await terminal.question(question);
  terminal.close();
  return answer.trim();
}

/** npm's approval link expires after about 5 minutes, so offer another try. */
async function run(
  command: string,
  args: string[],
  cwd: string,
): Promise<boolean> {
  console.log(`\n> ${command} ${args.join(" ")}`);
  if (dryRun) return true;
  while (spawnSync(command, args, { cwd, stdio: "inherit" }).status !== 0) {
    if (await ask("Enter to try again, or s to skip: ")) return false;
  }
  return true;
}

function readManifest(file: string): unknown {
  const args = ["-xOzf", basename(file), "package/package.json"];
  const result = spawnSync("tar", args, { cwd: dirname(file) });
  if (result.status !== 0) throw new Error(`cannot read ${file}`);
  return JSON.parse(result.stdout.toString());
}

async function publish(file: string, candidate: Candidate): Promise<void> {
  const label = `${candidate.name}@${candidate.version}`;
  const published = await publishedIntegrity(candidate);
  if (published === integrity(readFileSync(file))) {
    console.log(`${label} is already on npm.`);
    return;
  }
  if (published) throw new Error(`${label} on npm is a different file`);
  const target = `./${basename(file)}`;
  const options = ["--access", "public", "--tag", "next"];
  if (!(await run("npm", ["publish", target, ...options], dirname(file)))) {
    throw new Error(`${label} was not published`);
  }
}

function trust({ name, repository }: Candidate): Promise<boolean> {
  const target = ["--file", "publish.yml", "--repo", repository];
  const npm = ["--yes", NPM_WITH_TRUST, "trust", "github", name];
  const args = [...npm, ...target, "--allow-publish", "--yes"];
  return run("npx", args, process.cwd());
}

if (files.length === 0) {
  console.error("Usage: bun run npm:first-publish [--dry-run] <file.tgz>...");
  process.exit(2);
}

// Read every file before publishing any, so a bad one stops the whole batch.
const batch = files
  .map((file) => resolve(file))
  .map((file) => ({ file, candidate: readCandidate(readManifest(file)) }));
if (!dryRun) {
  if (!process.stdin.isTTY) throw new Error("run this in a real terminal");
  console.log("npm will ask you to approve in the browser. Packages:");
  for (const { candidate } of batch) console.log(`  ${candidate.name}`);
  await ask("Press Enter when you are ready. ");
}
for (const { file, candidate } of batch) await publish(file, candidate);

console.log(
  "\nIf npm offers to skip two-factor sign-in for 5 minutes, accept.",
);
const failed: string[] = [];
for (const { candidate } of batch) {
  if (!(await trust(candidate))) failed.push(candidate.name);
  // npm asks for a pause between these calls.
  if (!dryRun) await sleep(2000);
}
if (failed.length > 0) {
  console.error(`\nTrusted publisher not set up for: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(dryRun ? "\nDry run: nothing changed." : "\nAll done.");
