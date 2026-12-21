/** GitHub reads for the board scripts, through the `gh` CLI. Never writes. */
import { execFileSync } from "node:child_process";
import { readAll } from "./paginate.ts";
import {
  ITEMS_QUERY,
  MILESTONES_QUERY,
  PROJECTS_QUERY,
  RECENT_ISSUES_QUERY,
} from "./query.ts";
import type {
  BoardItem,
  FieldSchema,
  Milestone,
  Page,
  Project,
  RecentIssue,
} from "./types.ts";

interface Connection<N> {
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  nodes: N[];
}
interface ItemNode {
  isArchived: boolean;
  fieldValues: { nodes: { name?: string; field?: { name: string } }[] };
  content: {
    __typename: string;
    url?: string;
    state?: string;
    updatedAt?: string;
    closedByPullRequestsReferences?: {
      nodes: { url: string; state: string }[];
    };
  } | null;
}
interface ProjectNode {
  id: string;
  number: number;
  title: string;
  url: string;
  closed: boolean;
  readme: string | null;
  fields: { nodes: ({ name: string; options: { name: string }[] } | null)[] };
}

type Variables = Record<string, string | number>;

/** Retries because large GraphQL reads sometimes fail with HTTP 502. */
export function graphql(query: string, variables: Variables): unknown {
  const args = ["api", "graphql", "-f", `query=${query}`];
  for (const [key, value] of Object.entries(variables)) {
    // -F sends numbers as numbers, which Int! variables need.
    args.push(typeof value === "number" ? "-F" : "-f", `${key}=${value}`);
  }
  for (let tries = 1; ; tries++) {
    try {
      const text = execFileSync("gh", args, {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        stdio: ["ignore", "pipe", "pipe"],
      });
      return (JSON.parse(text) as { data: unknown }).data;
    } catch (error) {
      if (tries < 3) continue;
      // gh explains itself on stderr; Node's message repeats the whole query.
      const { stderr } = error as { stderr?: string };
      throw stderr?.trim() ? new Error(stderr.trim()) : error;
    }
  }
}

function page<N, T>(
  c: Connection<N>,
  total: number,
  map: (n: N) => T,
): Page<T> {
  const { hasNextPage: hasNext, endCursor: cursor } = c.pageInfo;
  return { total, hasNext, cursor, nodes: c.nodes.map(map) };
}

function paged(after: string | null, extra: Variables = {}): Variables {
  return after === null ? { ...extra } : { ...extra, after };
}

export function toBoardItem(node: ItemNode): BoardItem {
  const values: Record<string, string> = {};
  for (const v of node.fieldValues.nodes) {
    if (v.field?.name && v.name) values[v.field.name] = v.name;
  }
  return {
    type: node.content?.__typename ?? "Unreadable",
    url: node.content?.url ?? null,
    state: node.content?.state ?? null,
    archived: node.isArchived,
    status: values.Status ?? null,
    priority: values.Priority ?? null,
    values,
    updatedAt: node.content?.updatedAt ?? null,
    mergedFixes: (node.content?.closedByPullRequestsReferences?.nodes ?? [])
      .filter((pr) => pr.state === "MERGED")
      .map((pr) => pr.url),
  };
}

/** Every organization project, open or closed, without its items. */
export function listProjects(): Omit<Project, "items">[] {
  return readAll((after) => {
    const { organization } = graphql(PROJECTS_QUERY, paged(after)) as {
      organization: {
        projectsV2: Connection<ProjectNode> & { totalCount: number };
      };
    };
    const c = organization.projectsV2;
    return page(c, c.totalCount, (n) => ({
      id: n.id,
      number: n.number,
      title: n.title,
      url: n.url,
      closed: n.closed,
      readme: n.readme ?? "",
      fields: n.fields.nodes.flatMap((f): FieldSchema[] =>
        f?.name
          ? [{ name: f.name, options: f.options.map((o) => o.name) }]
          : [],
      ),
    }));
  });
}

export function readItems(number: number): BoardItem[] {
  return readAll((after) => {
    const { organization } = graphql(ITEMS_QUERY, paged(after, { number })) as {
      organization: {
        projectV2: {
          items: Connection<ItemNode> & { totalCount: number };
        } | null;
      };
    };
    const project = organization.projectV2;
    if (!project) throw new Error(`project ${number} cannot be read`);
    return page(project.items, project.items.totalCount, toBoardItem);
  });
}

interface MilestoneNode {
  number: number;
  title: string;
  url: string;
  open: { totalCount: number };
  closed: { totalCount: number };
  issues: Connection<{ url: string; updatedAt: string }> & {
    totalCount: number;
  };
}
interface RepoNode {
  name: string;
  isArchived: boolean;
  milestones: { totalCount: number; nodes: MilestoneNode[] };
}

/** Open milestones in unarchived repositories. */
export function readMilestones(): Milestone[] {
  const repos = readAll((after) => {
    const { organization } = graphql(MILESTONES_QUERY, paged(after)) as {
      organization: {
        repositories: Connection<RepoNode> & { totalCount: number };
      };
    };
    const c = organization.repositories;
    return page(c, c.totalCount, (n) => n);
  });
  return repos
    .filter((repo) => !repo.isArchived)
    .flatMap((repo) => {
      if (repo.milestones.nodes.length < repo.milestones.totalCount) {
        throw new Error(`${repo.name} has more open milestones than were read`);
      }
      return repo.milestones.nodes.map((m) => {
        if (m.issues.nodes.length < m.issues.totalCount) {
          throw new Error(`${repo.name} milestone ${m.number} is partly read`);
        }
        return {
          repo: repo.name,
          number: m.number,
          title: m.title,
          url: m.url,
          openCount: m.open.totalCount,
          closedCount: m.closed.totalCount,
          openIssues: m.issues.nodes,
        };
      });
    });
}

interface RecentNode {
  url: string;
  title: string;
  createdAt: string;
  repository: { name: string };
  labels: { nodes: { name: string }[] };
}

/** Open issues in unarchived repositories created since `since` (YYYY-MM-DD). */
export function readRecentIssues(since: string): RecentIssue[] {
  const search = `org:wazootech is:issue is:open archived:false created:>=${since}`;
  return readAll((after) => {
    const { search: c } = graphql(
      RECENT_ISSUES_QUERY,
      paged(after, { search }),
    ) as { search: Connection<RecentNode> & { issueCount: number } };
    return page(c, c.issueCount, (n) => ({
      url: n.url,
      repo: n.repository.name,
      title: n.title,
      labels: n.labels.nodes.map((l) => l.name),
      createdAt: n.createdAt,
    }));
  });
}

/** A project named by number, found among all organization projects. */
export function findProject(number: number): Omit<Project, "items"> {
  const project = listProjects().find((p) => p.number === number);
  if (!project) throw new Error(`no wazootech project numbered ${number}`);
  return project;
}
