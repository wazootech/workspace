import {
  deepStrictEqual,
  rejects,
  strictEqual,
  throws,
} from "node:assert/strict";
import { test } from "node:test";
import {
  integrity,
  needsPublish,
  publishedIntegrity,
  readBatch,
  readCandidate,
} from "./npm-candidate.ts";

const manifest = {
  name: "@wazootech/workspace",
  version: "0.8.5-rc.0",
  repository: { url: "git+https://github.com/wazootech/workspace-cli.git" },
};
const candidate = readCandidate(manifest);

test("reads a release candidate", () => {
  deepStrictEqual(candidate, {
    name: "@wazootech/workspace",
    version: "0.8.5-rc.0",
    repository: "wazootech/workspace-cli",
  });
});

test("refuses anything that is not our release candidate", () => {
  const other = { url: "git+https://github.com/other/workspace-cli.git" };
  for (const change of [
    { name: "@wazoo/workspace" },
    { version: "0.8.5" },
    { repository: undefined },
    { repository: other },
  ]) {
    throws(() => readCandidate({ ...manifest, ...change }));
  }
  throws(() => readCandidate(null));
});

test("tells published, missing and failing apart", async () => {
  const answer = (status: number, body: unknown) => () =>
    Promise.resolve(Response.json(body, { status }));
  const dist = { integrity: integrity(new Uint8Array([1])) };
  const published = await publishedIntegrity(candidate, answer(200, { dist }));
  strictEqual(published, dist.integrity);
  strictEqual(await publishedIntegrity(candidate, answer(404, {})), null);
  await rejects(publishedIntegrity(candidate, answer(503, {})), /503/);
});

test("never publishes over a different file", () => {
  const ours = integrity(new Uint8Array([1]));
  const theirs = integrity(new Uint8Array([2]));
  strictEqual(needsPublish("x", ours, null), true);
  strictEqual(needsPublish("x", ours, ours), false);
  throws(() => needsPublish("x", ours, theirs), /different file/);
});

test("one bad file stops the whole batch", () => {
  const files = ["a.tgz", "b.tgz", "c.tgz"];
  const bad = { ...manifest, version: "0.8.5" };
  for (const position of files.keys()) {
    const read = (file: string) =>
      files.indexOf(file) === position ? bad : manifest;
    throws(() => readBatch(files, read), /not a release candidate/);
  }
  strictEqual(readBatch(files, () => manifest).length, files.length);
});
