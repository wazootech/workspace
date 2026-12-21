/** Issue links in a project README that the README says stay off the project. */

const ISSUE_URL = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+/g;
const SAYS_EXCLUDED =
  /not (project )?items|stay(s)? out|exclu|do not add|don't add/i;

/**
 * Returns the issue URLs listed after a README line that says some issues are
 * intentionally not project items, such as "Context trackers ... not Project
 * items:". A README without such a line excludes nothing.
 */
export function readmeExclusions(readme: string): Set<string> {
  const excluded = new Set<string>();
  let inside = false;
  for (const line of readme.split("\n")) {
    if (SAYS_EXCLUDED.test(line)) {
      inside = true;
      for (const url of line.match(ISSUE_URL) ?? []) excluded.add(url);
      continue;
    }
    if (!inside) continue;
    const urls = line.match(ISSUE_URL) ?? [];
    const bullet = /^\s*([-*]|\d+\.)\s/.test(line);
    if (line.trim() !== "" && !bullet) inside = false;
    if (!inside) continue;
    for (const url of urls) excluded.add(url);
  }
  return excluded;
}
