/** Report-only sections outside any one project. Pure. */
import { readmeExclusions } from "./exclusions.ts";
import { link, listing } from "./markdown.ts";
import type { Milestone, Project, RecentIssue } from "./types.ts";

export const MILESTONES = "Open repository milestones";
export const MILESTONE_STALE = "Open milestone issues not updated for 14 days";
export const ADVISORY =
  "Advisory: issues opened in the last 24h, not on any open project";
const DAY = 24 * 60 * 60 * 1000;
const ADVISORY_LIMIT = 5;
const CHORE =
  /dependency dashboard|\bchore\b|\bbump\b|renovate|dependabot|update .*dependencies/i;
const CHORE_LABEL = /^(chore|dependencies|renovate|skip-changelog)$/i;

export function milestoneReport(
  milestones: Milestone[],
  takenAt: string,
): string[] {
  const now = Date.parse(takenAt);
  const rows = [...milestones]
    .sort((a, b) => a.url.localeCompare(b.url))
    .map((m) => {
      const ready = m.openCount === 0 ? "; ready to close" : "";
      return `- [${m.repo}#${m.number} ${m.title}](${m.url}): ${m.openCount} open, ${m.closedCount} closed${ready}`;
    });
  const idle = milestones.flatMap((m) =>
    m.openIssues.flatMap((issue) => {
      const days = Math.floor((now - Date.parse(issue.updatedAt)) / DAY);
      return days < 14 ? [] : [`- ${link(issue.url)}: ${days} days`];
    }),
  );
  return [listing(MILESTONES, rows), listing(MILESTONE_STALE, idle.sort())];
}

/** The repository name in an issue or pull request URL. */
function repoOf(url: string): string {
  return url.split("/").at(-3) ?? "";
}

export function advisory(
  projects: Project[],
  recent: RecentIssue[],
  takenAt: string,
): string {
  const onBoard = new Set(
    projects.flatMap((p) => p.items.flatMap((i) => i.url ?? [])),
  );
  const excluded = new Set(
    projects.flatMap((p) => [...readmeExclusions(p.readme)]),
  );
  const covered = new Set(
    projects.flatMap((p) =>
      p.items.flatMap((i) => (i.url ? [repoOf(i.url)] : [])),
    ),
  );
  const since = Date.parse(takenAt) - DAY;
  const matches = recent
    .filter((issue) => Date.parse(issue.createdAt) >= since)
    .filter((issue) => covered.has(issue.repo))
    .filter((issue) => !onBoard.has(issue.url) && !excluded.has(issue.url))
    .filter(
      (issue) =>
        !CHORE.test(issue.title) &&
        !issue.labels.some((label) => CHORE_LABEL.test(label)),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = matches
    .slice(0, ADVISORY_LIMIT)
    .map((issue) => `- ${link(issue.url)}: ${issue.title}`);
  if (matches.length > ADVISORY_LIMIT) {
    rows.push(`- ... and ${matches.length - ADVISORY_LIMIT} more`);
  }
  return listing(ADVISORY, rows);
}
