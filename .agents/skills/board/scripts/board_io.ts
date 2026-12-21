/** Reads and writes one item of one organization project through `gh`. */
import { execFileSync } from "node:child_process";
import { findProject, graphql } from "./github.ts";
import type { BoardIo, Change } from "./guard.ts";

const SETTLE_MS = 15_000;
const VALUES = `projectItems(first: 30) { nodes { id project { id }
  fieldValues(first: 50) { nodes { ... on ProjectV2ItemFieldSingleSelectValue {
    name field { ... on ProjectV2SingleSelectField { name } } } } } } }`;

export interface Field {
  id?: string;
  name?: string;
  options?: { id: string; name: string }[];
}
interface Node {
  id: string;
  project: { id: string };
  fieldValues: { nodes: { name?: string; field?: { name: string } }[] };
}
interface Data {
  repository: {
    issueOrPullRequest: { state: string; projectItems: { nodes: Node[] } };
  };
  node: { closed: boolean; fields: { nodes: Field[] } };
}

/** The project an edit targets, looked up by number and checked open. */
export interface Target {
  id: string;
  number: number;
}

/** Finds the project and refuses it when it is closed. */
export function openProject(number: number): Target {
  const project = findProject(number);
  if (project.closed) {
    throw new Error(
      `refused, nothing changed: project ${number} (${project.title}) is closed`,
    );
  }
  return { id: project.id, number };
}

/** The `gh project item-edit` arguments that name one field and its value. */
export function fieldArgs(change: Change, fields: Field[]): string[] {
  const single = fields.filter((f) => f.options !== undefined && f.id);
  const field = single.find((f) => f.name === change.field);
  if (!field?.id) {
    const valid = single.map((f) => f.name).join(", ");
    throw new Error(
      `no single-select field named "${change.field}" on this project. Use: ${valid}`,
    );
  }
  if (change.value === null) return ["--field-id", field.id, "--clear"];
  const option = field.options?.find((o) => o.name === change.value);
  if (!option) {
    const valid = field.options?.map((o) => o.name).join(", ");
    throw new Error(`${change.field} has no "${change.value}". Use: ${valid}`);
  }
  return ["--field-id", field.id, "--single-select-option-id", option.id];
}

/** parseTarget splits `<repo>#<number>` into its parts. */
export function parseTarget(target: string): { repo: string; number: string } {
  const found = /^([\w.-]+)#(\d+)$/.exec(target);
  if (!found) throw new Error(`expected <repo>#<number>, got "${target}"`);
  return { repo: found[1], number: found[2] };
}

/** ghBoard reads and writes the item for `target` on `project`. */
export function ghBoard(target: string, project: Target): BoardIo {
  const { repo, number } = parseTarget(target);
  const query = `query($repo: String!, $project: ID!) {
    repository(owner: "wazootech", name: $repo) {
      issueOrPullRequest(number: ${number}) {
        ... on Issue { state ${VALUES} }
        ... on PullRequest { state ${VALUES} }
      }
    }
    node(id: $project) { ... on ProjectV2 { closed fields(first: 50) { nodes {
      ... on ProjectV2SingleSelectField { id name options { id name } } } } } }
  }`;
  const fetch = () => {
    const data = graphql(query, { repo, project: project.id }) as Data;
    if (data.node.closed) {
      throw new Error(`project ${project.number} is closed`);
    }
    const issue = data.repository.issueOrPullRequest;
    if (!issue) throw new Error(`${target} is not an issue or pull request`);
    const item = issue.projectItems.nodes.find(
      (n) => n.project.id === project.id,
    );
    if (!item) {
      throw new Error(`${target} is not on project ${project.number}`);
    }
    return { state: issue.state, item, fields: data.node.fields.nodes };
  };
  return {
    read() {
      const { state, item } = fetch();
      const values = item.fieldValues.nodes.flatMap((v) =>
        v.field && v.name ? [[v.field.name, v.name]] : [],
      );
      return { state, values: Object.fromEntries(values) };
    },
    prepare(changes) {
      const { item, fields } = fetch();
      const edits = changes.map((change) => fieldArgs(change, fields));
      const base = ["project", "item-edit", "--project-id", project.id];
      return () => {
        for (const edit of edits) {
          execFileSync("gh", [...base, "--id", item.id, ...edit], {
            stdio: ["ignore", "ignore", "pipe"],
          });
        }
      };
    },
    settle: () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS)),
  };
}
