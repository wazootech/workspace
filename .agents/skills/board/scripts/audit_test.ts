import {
  deepStrictEqual,
  match,
  ok,
  strictEqual,
  throws,
} from "node:assert/strict";
import { test } from "node:test";
import { takeProject } from "./args.ts";
import { readmeExclusions } from "./exclusions.ts";
import { attempt, readAll } from "./paginate.ts";
import { report } from "./report.ts";
import type { BoardItem, Milestone, Project, RecentIssue } from "./types.ts";

const url = (n: number) => `https://github.com/acme/app/issues/${n}`;
const item = (n: number, over: Partial<BoardItem> = {}): BoardItem => {
  const base: BoardItem = {
    type: "Issue",
    url: url(n),
    state: "OPEN",
    archived: false,
    status: "Todo",
    priority: "Medium",
    values: {},
    updatedAt: "2026-01-30T00:00:00Z",
    mergedFixes: [],
    ...over,
  };
  const values: Record<string, string> = { ...base.values };
  if (base.status !== null) values.Status = base.status;
  if (base.priority !== null) values.Priority = base.priority;
  return { ...base, values: over.values ?? values };
};
const project = (over: Partial<Project> = {}): Project => ({
  id: "P1",
  number: 1,
  title: "Alpha",
  url: "https://github.com/orgs/acme/projects/1",
  closed: false,
  readme: "",
  fields: [
    { name: "Status", options: ["Todo", "In Progress", "Done"] },
    { name: "Priority", options: ["Critical", "High", "Medium", "Low"] },
  ],
  items: [],
  ...over,
});
const good = <T>(value: T) => ({ ok: true as const, value });
const bad = { ok: false as const, reason: "HTTP 502" };
const NOW = "2026-01-31T00:00:00Z";

function listed(text: string, heading: string): string[] {
  const block = text.split("### ").find((b) => b.startsWith(heading)) ?? "";
  return [...block.matchAll(/\[app#(\d+)\]/g)].map((m) => m[1]);
}

test("each project check lists exactly its matches", () => {
  const p = project({
    items: [
      item(1),
      item(2, { priority: null }),
      item(3, { state: "CLOSED", status: "In Progress" }),
      item(4, { status: "Done" }),
      item(5, { status: "Done", archived: true }),
      item(6, { status: null, priority: null }),
    ],
  });
  const text = report(
    { projects: good([p]), milestones: good([]), recent: good([]) },
    NOW,
  );
  match(text, /## Project 1: Alpha/);
  deepStrictEqual(listed(text, "Closed issues"), ["3"]);
  match(text, /missing triage fields \(Status, Priority\): 2\n/);
  match(text, /\[app#2\]\([^)]+\): no Priority/);
  match(text, /\[app#6\]\([^)]+\): no Status, Priority/);
  deepStrictEqual(listed(text, "Open issues whose Status is Done"), ["4"]);
});

test("only triage fields that exist on the project are checked", () => {
  const p = project({
    fields: [{ name: "Status", options: ["Todo", "In Progress", "Done"] }],
    items: [item(1, { priority: null })],
  });
  const text = report(
    { projects: good([p]), milestones: good([]), recent: good([]) },
    NOW,
  );
  match(text, /missing triage fields \(Status\): 0/);
});

test("README exclusions are left out of missing triage", () => {
  const readme = [
    "Context trackers, intentionally not Project items:",
    "",
    `- Tracker: ${url(2)}`,
    "",
    `Other link: ${url(3)}`,
  ].join("\n");
  deepStrictEqual([...readmeExclusions(readme)], [url(2)]);
  const p = project({ readme, items: [item(2, { priority: null })] });
  const text = report(
    { projects: good([p]), milestones: good([]), recent: good([]) },
    NOW,
  );
  match(text, /missing triage fields[^\n]*: 0/);
});

test("In Progress items show merged fixes; stale covers high and active", () => {
  const idle = "2026-01-17T00:00:00Z";
  const p = project({
    items: [
      item(1, {
        status: "In Progress",
        mergedFixes: [url(90)],
        updatedAt: idle,
      }),
      item(2, { priority: "High", updatedAt: idle }),
      item(3, { priority: "P1", updatedAt: idle }),
      item(4, { priority: "Low", updatedAt: idle }),
      item(5, { priority: "Critical", updatedAt: idle, state: "CLOSED" }),
    ],
  });
  const text = report(
    { projects: good([p]), milestones: good([]), recent: good([]) },
    NOW,
  );
  match(text, /merged linked fixes: 1\n/);
  match(text, /\[app#1\]\([^)]+\): \[app#90\]/);
  match(text, /not updated for 14 days: 3\n/);
});

test("a failed project read never reports a project check", () => {
  const text = report(
    { projects: bad, milestones: good([]), recent: good([]) },
    NOW,
  );
  match(text, /Open projects: NOT RUN\nHTTP 502/);
  ok(!text.includes("## Project 1"));
  match(text, /Advisory[^\n]*: NOT RUN/);
});

test("milestones flag ready to close and stale open issues", () => {
  const m = (n: number, openCount: number, issues: string[]): Milestone => ({
    repo: "app",
    number: n,
    title: `m${n}`,
    url: `https://github.com/acme/app/milestone/${n}`,
    openCount,
    closedCount: 3,
    openIssues: issues.map((updatedAt, i) => ({ url: url(i + 1), updatedAt })),
  });
  const text = report(
    {
      projects: good([]),
      milestones: good([
        m(1, 0, []),
        m(2, 2, ["2026-01-01T00:00:00Z", "2026-01-30T00:00:00Z"]),
      ]),
      recent: good([]),
    },
    NOW,
  );
  match(text, /milestone\/1\): 0 open, 3 closed; ready to close/);
  match(text, /milestone issues not updated for 14 days: 1\n- \[app#1\]/);
});

test("advisory lists recent issues off every open project, not chores", () => {
  const recent = (n: number, title: string): RecentIssue => ({
    url: url(n),
    repo: "app",
    title,
    labels: [],
    createdAt: "2026-01-30T12:00:00Z",
  });
  const p = project({ items: [item(1)] });
  const text = report(
    {
      projects: good([p]),
      milestones: good([]),
      recent: good(
        [
          recent(1, "already on the board"),
          recent(2, "Crash on save"),
          recent(3, "Dependency Dashboard"),
          recent(9, "Old"),
        ].map((r, i) =>
          i === 3 ? { ...r, createdAt: "2026-01-20T00:00:00Z" } : r,
        ),
      ),
    },
    NOW,
  );
  match(text, /not on any open project: 1\n- \[app#2\][^\n]*: Crash on save/);
});

test("--project takes a number and rejects anything else", () => {
  deepStrictEqual(takeProject(["--project", "4"]), { project: 4, rest: [] });
  deepStrictEqual(takeProject(["--project=5", "a"]), {
    project: 5,
    rest: ["a"],
  });
  strictEqual(takeProject(["a"]).project, null);
  throws(() => takeProject(["--project", "x"]), /project number/);
  throws(() => takeProject(["--project", "1", "--project", "2"]), /only once/);
});

test("a short or broken page sequence throws", () => {
  const page = { total: 2, hasNext: false, cursor: null, nodes: [1] };
  throws(() => readAll(() => page), /1 of 2/);
  throws(() => readAll(() => ({ ...page, hasNext: true })), /no cursor/);
  const result = attempt(() => readAll(() => page));
  strictEqual(result.ok, false);
});
