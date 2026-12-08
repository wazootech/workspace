/** Adds one issue to the Big Picture board through the `gh` CLI. */
import { execFileSync } from "node:child_process";
import type { Adder, Found } from "./add.ts";
import { parseTarget } from "./board_io.ts";
import { graphql, PROJECT_ID } from "./github.ts";

const PROJECT_NUMBER = "2";
const TRIES = 10;
const WAIT_MS = 3_000;

interface Data {
  repository: {
    issue: {
      state: string;
      projectItems: { nodes: { project: { id: string } }[] };
    } | null;
  };
}

/** ghAdder adds `target` (`<repo>#<number>`) to the board when it is missing. */
export function ghAdder(target: string): Adder {
  const { repo, number } = parseTarget(target);
  const query = `query($repo: String!) {
    repository(owner: "wazootech", name: $repo) { issue(number: ${number}) {
      state projectItems(first: 20) { nodes { project { id } } } } }
  }`;
  const find = (): Found => {
    const { issue } = (graphql(query, { repo }) as Data).repository;
    if (!issue) throw new Error(`${target} is not an issue`);
    const onBoard = issue.projectItems.nodes.some(
      (node) => node.project.id === PROJECT_ID,
    );
    return { state: issue.state, onBoard };
  };
  const url = `https://github.com/wazootech/${repo}/issues/${number}`;
  return {
    find,
    add() {
      const args = ["project", "item-add", PROJECT_NUMBER, "--url", url];
      execFileSync("gh", [...args, "--owner", "wazootech"], {
        stdio: ["ignore", "ignore", "pipe"],
      });
    },
    async arrive() {
      for (let tries = 0; tries < TRIES; tries++) {
        if (find().onBoard) return;
        await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
      }
      throw new Error(`added, but ${target} is not on the board yet. Check it`);
    },
  };
}
