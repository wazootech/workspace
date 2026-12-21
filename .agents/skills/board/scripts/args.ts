/** Command-line parsing shared by audit.ts and edit.ts. Pure. */

export interface Parsed {
  /** The project number given with --project, or null. */
  project: number | null;
  rest: string[];
}

/** Pulls `--project N`, `--project=N`, or `--project-number N` out of args. */
export function takeProject(args: string[]): Parsed {
  const rest: string[] = [];
  let text: string | null = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const flag = /^--project(-number)?(=.*)?$/.exec(arg);
    if (!flag) {
      rest.push(arg);
      continue;
    }
    if (text !== null) throw new Error("give --project only once");
    text = flag[2] === undefined ? (args[++i] ?? "") : flag[2].slice(1);
  }
  if (text === null) return { project: null, rest };
  if (!/^\d+$/.test(text) || Number(text) < 1) {
    throw new Error(`--project needs a project number, got "${text}"`);
  }
  return { project: Number(text), rest };
}
