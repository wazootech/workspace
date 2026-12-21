/** Turns complete reads into the Markdown report. Pure. */
import { FIXED, merged, STALE, stale } from "./activity.ts";
import { readmeExclusions } from "./exclusions.ts";
import {
  ADVISORY,
  advisory,
  MILESTONES,
  MILESTONE_STALE,
  milestoneReport,
} from "./org_report.ts";
import { link, listing, notRun, section } from "./markdown.ts";
import type {
  BoardItem,
  Fetched,
  Milestone,
  Project,
  RecentIssue,
} from "./types.ts";

export const UNSYNCED = "Closed issues whose Status is not Done";
export const UNTRIAGED = "Open items missing triage fields";
export const DRIFT = "Open issues whose Status is Done";

/** Single-select fields that triage fills in, when a project has them. */
const TRIAGE = ["Status", "Priority", "Category", "Subsystem"];

const isIssue = (item: BoardItem, state: string) =>
  item.type === "Issue" && item.state === state;

function projectReport(project: Project, takenAt: string): string[] {
  const live = project.items.filter((item) => !item.archived);
  const excluded = readmeExclusions(project.readme);
  const names = new Set(project.fields.map((f) => f.name));
  const triage = TRIAGE.filter((name) => names.has(name));
  const fields = project.fields
    .map((f) => `${f.name} (${f.options.join(", ")})`)
    .join("; ");
  const open = live.filter((i) => i.state === "OPEN").length;
  const out = [
    `## Project ${project.number}: ${project.title}`,
    [
      project.url,
      `Items: ${project.items.length} (${open} open)`,
      `Single-select fields: ${fields || "none"}`,
    ].join("\n"),
  ];
  const urls = (keep: (item: BoardItem) => boolean) =>
    live.filter(keep).flatMap((item) => item.url ?? []);

  out.push(
    section(
      UNSYNCED,
      urls((i) => isIssue(i, "CLOSED") && i.status !== "Done"),
    ),
  );

  const missing = live.flatMap((item) => {
    if (item.state !== "OPEN" || item.status === "Done" || !item.url) return [];
    if (excluded.has(item.url)) return [];
    const gaps = triage.filter((name) => item.values[name] === undefined);
    return gaps.length > 0
      ? [`- ${link(item.url)}: no ${gaps.join(", ")}`]
      : [];
  });
  out.push(
    listing(
      `${UNTRIAGED}${triage.length > 0 ? ` (${triage.join(", ")})` : ""}`,
      missing.sort(),
    ),
  );
  out.push(merged(live), stale(live, takenAt));
  out.push(
    section(
      DRIFT,
      urls((i) => isIssue(i, "OPEN") && i.status === "Done"),
    ),
  );
  return out;
}

export interface Reads {
  projects: Fetched<Project[]>;
  milestones: Fetched<Milestone[]>;
  recent: Fetched<RecentIssue[]>;
}

export function report(reads: Reads, takenAt: string): string {
  const out = [`## Project audit, ${takenAt}`];
  const { projects, milestones, recent } = reads;
  if (projects.ok) {
    const list = projects.value
      .map((p) => `${p.number} (${p.title})`)
      .join(", ");
    out.push(`Open projects read: ${projects.value.length}: ${list}`);
    for (const project of projects.value) {
      out.push(...projectReport(project, takenAt));
    }
  } else {
    out.push(notRun("Open projects", projects.reason));
  }
  if (milestones.ok) out.push(...milestoneReport(milestones.value, takenAt));
  else {
    out.push(notRun(MILESTONES, milestones.reason));
    out.push(notRun(MILESTONE_STALE, milestones.reason));
  }
  if (projects.ok && recent.ok) {
    out.push(advisory(projects.value, recent.value, takenAt));
  } else {
    const reason = projects.ok ? recent : projects;
    out.push(notRun(ADVISORY, reason.ok ? "" : reason.reason));
  }
  return out.join("\n\n");
}

export { FIXED, STALE };
