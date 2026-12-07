import { createHash } from "node:crypto";

export interface Candidate {
  name: string;
  version: string;
  /** GitHub repository, as `owner/repo`. */
  repository: string;
}

/** Checks what a first publish needs and returns it; throws on anything else. */
export function readCandidate(manifest: unknown): Candidate {
  const { name, version, repository } = Object(manifest) as Record<
    string,
    unknown
  >;
  if (typeof name !== "string" || !/^@wazootech\/[a-z0-9-]+$/.test(name)) {
    throw new Error(`name is not in the @wazootech scope: ${String(name)}`);
  }
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+-rc\.\d+$/.test(version)) {
    throw new Error(`${name}: not a release candidate: ${String(version)}`);
  }
  const url: unknown = Object(repository).url;
  const match =
    typeof url === "string" &&
    /^git\+https:\/\/github\.com\/(wazootech\/[a-z0-9.-]+)\.git$/.exec(url);
  if (!match || !match[1]) {
    throw new Error(`${name}: repository.url is not ours: ${String(url)}`);
  }
  return { name, version, repository: match[1] };
}

export function integrity(file: Uint8Array): string {
  return `sha512-${createHash("sha512").update(file).digest("base64")}`;
}

/** A candidate file and what its manifest says. */
export interface BatchItem {
  file: string;
  candidate: Candidate;
}

/** Reads and checks every file before any is published: one bad file throws. */
export function readBatch(
  files: string[],
  readManifest: (file: string) => unknown,
): BatchItem[] {
  return files.map((file) => ({
    file,
    candidate: readCandidate(readManifest(file)),
  }));
}

/**
 * Whether a candidate file still needs publishing, given npm's checksum for its
 * version: not when npm already holds this file, and never over a different one.
 */
export function needsPublish(
  label: string,
  local: string,
  published: string | null,
): boolean {
  if (published === local) return false;
  if (published) throw new Error(`${label} on npm is a different file`);
  return true;
}

/** npm's checksum for the published version, or null if it isn't published. */
export async function publishedIntegrity(
  { name, version }: Candidate,
  fetcher: (url: string) => Promise<Response> = fetch,
): Promise<string | null> {
  const url = `https://registry.npmjs.org/${name.replace("/", "%2f")}/${version}`;
  const response = await fetcher(url);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`npm answered ${response.status}: ${url}`);
  const body = (await response.json()) as { dist: { integrity: string } };
  return body.dist.integrity;
}
