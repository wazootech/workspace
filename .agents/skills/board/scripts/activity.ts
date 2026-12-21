/** Merged fixes and stale active items. Pure. */
import { link, listing } from "./markdown.ts";
import type { BoardItem } from "./types.ts";

export const FIXED = "Open In Progress items and merged linked fixes";
export const STALE =
  "Open high-priority or In Progress items not updated for 14 days";
const DAY = 24 * 60 * 60 * 1000;
const HIGH = new Set(["Critical", "High", "P0", "P1"]);

export function merged(items: BoardItem[]): string {
  const rows = items
    .filter((item) => item.state === "OPEN" && item.status === "In Progress")
    .flatMap((item) => {
      if (item.url === null) return [];
      const fixes = item.mergedFixes.map(link).join(", ");
      return [`- ${link(item.url)}: ${fixes || "no merged linked fix"}`];
    });
  return listing(FIXED, rows.sort());
}

export function stale(items: BoardItem[], takenAt: string): string {
  const now = Date.parse(takenAt);
  const rows = items.flatMap((item) => {
    if (item.state !== "OPEN" || item.status === "Done") return [];
    if (item.url === null || item.updatedAt === null) return [];
    const high = item.priority !== null && HIGH.has(item.priority);
    const active = item.status === "In Progress";
    if (!high && !active) return [];
    const days = Math.floor((now - Date.parse(item.updatedAt)) / DAY);
    if (days < 14) return [];
    const why = [high ? item.priority : null, active ? "In Progress" : null]
      .filter((w) => w !== null)
      .join(", ");
    return [`- ${why} ${link(item.url)}: ${days} days`];
  });
  return listing(STALE, rows.sort());
}
