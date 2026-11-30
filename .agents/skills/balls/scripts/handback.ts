/** When a change request or a review ask has gone back to its reviewer. */
import type { Activity } from "./activity.ts";
import { requestedBy } from "./signals.ts";
import type { Item } from "./types.ts";

const headDate = (item: Item) =>
  item.commits?.nodes.at(-1)?.commit.committedDate ?? "";

/**
 * Whether the head moved after something said in a review. The commit it was
 * made on also reveals force pushes and old commit dates; without one, only the
 * head commit's date is left to compare.
 */
export function pushedSince(item: Item, said: Activity): boolean {
  if (said.commit !== undefined) return said.commit !== item.headRefOid;
  return headDate(item) > said.createdAt;
}

/** When the review now requested from this person was last asked for. */
function requestedAt(item: Item, reviewer: string): string | undefined {
  if (!requestedBy(item, reviewer)) return undefined;
  return (item.requests?.nodes ?? [])
    .filter((e) => e.requestedReviewer?.login === reviewer)
    .map((e) => e.createdAt)
    .sort()
    .at(-1);
}

/** They reviewed the current head and wrote something, so they have looked. */
function lookedAtHead(item: Item, reviewer: string): boolean {
  return (item.reviews?.nodes ?? []).some(
    (r) =>
      r.author?.login === reviewer &&
      r.state !== "PENDING" &&
      r.body.trim() !== "" &&
      r.commit?.oid !== undefined &&
      r.commit.oid === item.headRefOid,
  );
}

/**
 * A standing change request that waits on its reviewer: their review is
 * requested again, or the head moved and they have not written about it.
 */
export function backWithReviewer(item: Item, verdict: Activity): boolean {
  if (requestedBy(item, verdict.author)) return true;
  return pushedSince(item, verdict) && !lookedAtHead(item, verdict.author);
}

/** An earlier review ask that a push and a new request to its author answered. */
export function handedBack(item: Item, ask: Activity): boolean {
  const at = requestedAt(item, ask.author);
  return at !== undefined && ask.createdAt < at && pushedSince(item, ask);
}

/** Who sent the user's change request back to them, and since when. */
export function handoff(item: Item, user: string, block: Activity): Activity {
  const at = requestedAt(item, user) ?? headDate(item);
  return {
    author: item.author?.login ?? "unknown",
    body: "",
    // Old commit dates must not date the handoff before the review itself.
    createdAt: at > block.createdAt ? at : block.createdAt,
  };
}
