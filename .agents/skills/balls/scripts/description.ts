/** Asks made in an issue or pull request description. */
import { actionsBy } from "./activity.ts";
import type { Activity } from "./activity.ts";
import { acknowledged, mentions } from "./signals.ts";
import type { Item } from "./types.ts";

/**
 * A description that mentions the user, until they do anything on the item or
 * thumb it up. A question that names nobody is not aimed at this user. The noise
 * filter does not apply: a mention is addressed, however short the text.
 */
export function descriptionAsk(item: Item, user: string): Activity[] {
  const author = item.author?.login ?? "unknown";
  const body = item.body ?? "";
  const open =
    author !== user &&
    mentions(body, user) &&
    !acknowledged(item.thumbs, user) &&
    actionsBy(item, user).length === 0;
  return open ? [{ author, body, createdAt: item.createdAt }] : [];
}
