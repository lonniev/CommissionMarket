/**
 * A new commission opened from another system, such as FolioSteward, names its
 * source with `?ref=` (a URI such as folio://office/<office_id>/<kind>/<id>) and
 * may suggest a title with `?title=`. The ref is shown read-only and posted
 * with the task as its `refs`.
 */

/** The source ref from the query, trimmed; empty when there is none. */
export const sourceRefOf = (raw: string | null | undefined): string => (raw ?? "").trim();

/** The suggested title from the query, trimmed and no longer than the title field allows. */
export const sourceTitleOf = (raw: string | null | undefined): string => (raw ?? "").trim().slice(0, 190);

/** Where a source ref came from, for the read-only line: FolioSteward's refs start with folio://. */
export const sourceFrom = (ref: string): "foliosteward" | "other" => (ref.startsWith("folio://") ? "foliosteward" : "other");

/**
 * What taskbooth_post_task is sent about the source: `refs: [ref]`, or nothing
 * when the commission has no source. TaskBooth stores `refs` once
 * taskbooth-mcp #89 is deployed.
 */
export function refsForPost(ref: string | undefined): { refs?: [string] } {
  const clean = sourceRefOf(ref);
  return clean ? { refs: [clean] } : {};
}
