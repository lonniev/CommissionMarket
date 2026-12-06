/**
 * One npub, two lenses on the same commissions: Hire, as the client who commissions work, and
 * Studio, as the professional who does it. The lens is only where the page opens; every page
 * stays reachable from either. It is kept on this device as a property that never leaves it.
 */

import { readProperty, writeProperty } from "@tollbooth-dpyc/web";

export type Lens = "hire" | "studio";

export const LENSES: readonly Lens[] = ["hire", "studio"];

/** Where each lens opens. */
export const LENS_HREF: Record<Lens, string> = { hire: "/commissions", studio: "/studio" };

const PROPERTY = "lens";

/** A kept value as a lens; anything else is Hire, where the site always opened. */
export const lensOf = (value: unknown): Lens => (value === "studio" ? "studio" : "hire");

export const readLens = (): Lens => lensOf(readProperty<unknown>(PROPERTY, "hire"));

export function keepLens(lens: Lens): void {
  if (readLens() !== lens) writeProperty(PROPERTY, lens);
}
