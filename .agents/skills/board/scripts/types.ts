/** Shapes shared by the board audit. */

/** One single-select field of a project, as the project defines it now. */
export interface FieldSchema {
  name: string;
  options: string[];
}

export interface BoardItem {
  /** Issue, PullRequest, DraftIssue, or Unreadable when GitHub hides it. */
  type: string;
  url: string | null;
  state: string | null;
  archived: boolean;
  status: string | null;
  priority: string | null;
  /** Every single-select value on the item, by field name. */
  values: Record<string, string>;
  updatedAt: string | null;
  /** Merged pull requests GitHub links as closing this issue. */
  mergedFixes: string[];
}

/** One organization project and the items on it. */
export interface Project {
  id: string;
  number: number;
  title: string;
  url: string;
  closed: boolean;
  readme: string;
  /** Single-select fields only; other field types are not audited. */
  fields: FieldSchema[];
  items: BoardItem[];
}

/** An open repository milestone. */
export interface Milestone {
  repo: string;
  number: number;
  title: string;
  url: string;
  openCount: number;
  closedCount: number;
  openIssues: { url: string; updatedAt: string }[];
}

/** An open issue, for the advisory list of recent issues. */
export interface RecentIssue {
  url: string;
  repo: string;
  title: string;
  labels: string[];
  createdAt: string;
}

/** A read that either finished completely or says why it did not. */
export type Fetched<T> = { ok: true; value: T } | { ok: false; reason: string };

export interface Page<T> {
  total: number;
  hasNext: boolean;
  cursor: string | null;
  nodes: T[];
}
