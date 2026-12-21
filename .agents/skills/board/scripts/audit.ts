/**
 * Prints the audit of every open organization project, or of one project
 * named with --project <number>. Only reads. Exits 1 if any check could not
 * run.
 */
import process from "node:process";
import { takeProject } from "./args.ts";
import { listProjects, readItems } from "./github.ts";
import { readMilestones, readRecentIssues } from "./org_io.ts";
import { attempt } from "./paginate.ts";
import { report } from "./report.ts";
import type { Project } from "./types.ts";

function readProjects(only: number | null): Project[] {
  const all = listProjects();
  let chosen = all.filter((p) => !p.closed);
  if (only !== null) {
    const found = all.find((p) => p.number === only);
    if (!found) throw new Error(`no wazootech project numbered ${only}`);
    if (found.closed) throw new Error(`project ${only} is closed`);
    chosen = [found];
  }
  return chosen
    .sort((a, b) => a.number - b.number)
    .map((p) => ({ ...p, items: readItems(p.number) }));
}

function main(): void {
  let only: number | null;
  try {
    const parsed = takeProject(process.argv.slice(2));
    if (parsed.rest.length > 0) {
      throw new Error(`unknown argument "${parsed.rest[0]}"`);
    }
    only = parsed.project;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error("usage: audit.ts [--project <number>]");
    process.exitCode = 1;
    return;
  }
  const takenAt = new Date().toISOString();
  const since = new Date(Date.parse(takenAt) - 2 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const projects = attempt(() => readProjects(only));
  const milestones = attempt(readMilestones);
  const recent = attempt(() => readRecentIssues(since));
  console.log(report({ projects, milestones, recent }, takenAt));
  if (!projects.ok || !milestones.ok || !recent.ok) process.exitCode = 1;
}

if (import.meta.main) main();
