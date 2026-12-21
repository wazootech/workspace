/** Reads of milestones and recent issues for the audit, through `gh`. Never writes. */
import { readAll } from "./paginate.ts";
import { MILESTONES_QUERY, RECENT_ISSUES_QUERY } from "./query.ts";
import { type Connection, graphql, page, paged } from "./github.ts";
import type { Milestone, RecentIssue } from "./types.ts";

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
