/**
 * An artist's profile: what they show clients of the work they take on. Task Booth keeps it and
 * never lists it; the artist names who may read it. Name and picture come from their Nostr profile.
 */

import type { Said } from "../i18n/index.ts";
import { satsFrom } from "./orgs.ts";
import { ask } from "./tasks.ts";
import { dayKeyOf, endOfDay } from "./when.ts";

export const LISTINGS = ["private", "invite"] as const;
export type Listing = (typeof LISTINGS)[number];
export const RATE_UNITS = ["hour", "day", "piece", "project"] as const;
export type RateUnit = (typeof RATE_UNITS)[number];
export const AVAILABILITY = ["open", "limited", "closed"] as const;
export type Availability = (typeof AVAILABILITY)[number];
export const MAX_DISCIPLINES = 8;
export const MAX_RATES = 10;
export const MAX_PORTFOLIO = 12;
export const MAX_VIEWERS = 500;

export interface Rate { label: string; unit: RateUnit; sats: number; note: string }
export interface Work { title: string; url: string; note: string }

/** What an artist shows, as Task Booth hands it to anyone they let read it. */
export interface ArtistProfile {
  headline: string;
  disciplines: string[];
  about_work: string;
  rate_card: Rate[];
  availability: { status: Availability; next_open_at: number; note: string };
  portfolio: Work[];
  updated_at: number;
}

/** Your own profile adds who may read it. */
export interface OwnProfile extends ArtistProfile {
  listing: Listing;
  viewers: string[];
}

/** The profile as the form holds it: what was typed. */
export interface ProfileRows {
  headline: string;
  disciplines: string;
  about: string;
  rates: { label: string; unit: RateUnit; sats: string; note: string }[];
  status: Availability;
  nextOpen: string;
  freeNote: string;
  works: Work[];
  listing: Listing;
  viewers: string[];
}

/** What `save_artist_profile` takes. */
export type ProfileInput = Omit<OwnProfile, "updated_at">;

export const rowsOf = (p: OwnProfile | null): ProfileRows => ({
  headline: p?.headline ?? "",
  disciplines: (p?.disciplines ?? []).join(", "),
  about: p?.about_work ?? "",
  rates: (p?.rate_card ?? []).map((r) => ({ ...r, sats: String(r.sats) })),
  status: p?.availability.status ?? "open",
  nextOpen: p?.availability.next_open_at ? dayKeyOf(p.availability.next_open_at) : "",
  freeNote: p?.availability.note ?? "",
  works: (p?.portfolio ?? []).map((w) => ({ ...w })),
  listing: p?.listing ?? "private",
  viewers: [...(p?.viewers ?? [])],
});

/** The form's rows as a profile to keep, or the message that says what to fix before paying to save it. */
export function profileFrom(rows: ProfileRows): { profile: ProfileInput } | { problem: Said } {
  const disciplines = [...new Set(rows.disciplines.split(/[,;\n]+/).map((d) => d.trim()).filter(Boolean))];
  if (disciplines.length > MAX_DISCIPLINES) return { problem: { key: "artist.tooManyDisciplines", vars: { max: MAX_DISCIPLINES } } };
  const rates: Rate[] = [];
  for (const r of rows.rates.filter((r) => r.label.trim() || r.sats.trim() || r.note.trim())) {
    const label = r.label.trim();
    if (!label) return { problem: { key: "artist.rateNeedsLabel" } };
    const sats = satsFrom(r.sats);
    if (!(sats >= 1)) return { problem: { key: "artist.rateWholeSats", vars: { label } } };
    rates.push({ label, unit: r.unit, sats, note: r.note.trim() });
  }
  const works: Work[] = [];
  for (const w of rows.works.filter((w) => w.title.trim() || w.url.trim() || w.note.trim())) {
    const title = w.title.trim();
    if (!title) return { problem: { key: "artist.workNeedsTitle" } };
    if (!/^https:\/\/\S+$/.test(w.url.trim())) return { problem: { key: "artist.workNeedsHttps", vars: { title } } };
    works.push({ title, url: w.url.trim(), note: w.note.trim() });
  }
  if (rows.nextOpen && endOfDay(rows.nextOpen) === null) return { problem: { key: "artist.badDay" } };
  return {
    profile: {
      headline: rows.headline.trim(), disciplines, about_work: rows.about.trim(), rate_card: rates,
      availability: { status: rows.status, next_open_at: rows.nextOpen ? endOfDay(rows.nextOpen) ?? 0 : 0, note: rows.freeNote.trim() },
      portfolio: works, listing: rows.listing, viewers: rows.listing === "invite" ? rows.viewers : [],
    },
  };
}

export const artistHref = (npub: string) => `/artists/${encodeURIComponent(npub)}`;

/** Your own profile, or null before you keep one. */
export const ownArtistProfile = async () => (await ask<{ profile: OwnProfile | null }>("get_artist_profile")).profile;

/** An artist's profile, if they let you read it (refused, in Task Booth's words, if not); null for your own before you keep one. */
export const artistProfile = async (npub: string) =>
  (await ask<{ profile: ArtistProfile | null }>("get_artist_profile", { of_npub: npub })).profile;

export const saveArtistProfile = async (profile: ProfileInput) => { await ask("save_artist_profile", { ...profile }); };
