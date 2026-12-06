/**
 * Pitches: an artist offers one client a commission. Only the two of them read it. The client
 * accepts by posting a commission from it, which is for the artist alone; or declines it.
 */

import type { Said } from "../i18n/index.ts";
import { MAX_AHEAD_PCT } from "./money.ts";
import { rubricFrom, type GradeRow, type Rubric } from "./rubric.ts";
import { ask } from "./tasks.ts";
import { dayKeyOf, endOfDay } from "./when.ts";

export const MAX_OPEN = 3;
export type PitchState = "sent" | "accepted" | "declined" | "withdrawn" | "expired";

export interface Proposal {
  title: string;
  brief: string;
  deliverables: string[];
  rubric: Rubric;
  deposit_pct: number;
  /** 0 when the artist left it to the client. */
  needed_by: number;
}

export interface Pitch {
  pitch_id: string;
  artist: string;
  client: string;
  state: PitchState;
  /** The commission the client posted from it, once accepted. */
  task_id: string;
  created_at: number;
  updated_at: number;
  expires_at: number;
  message: string;
  proposal: Proposal;
  reason?: string;
}

/** A pitch as the compose form holds it: what was typed. */
export interface PitchRows {
  client: string;
  message: string;
  title: string;
  brief: string;
  deliverables: string;
  grades: GradeRow[];
  deposit: string;
  neededBy: string;
  expires: string;
}

export const blankPitch = (grades: GradeRow[]): PitchRows => ({
  client: "", message: "", title: "", brief: "", deliverables: "", grades, deposit: "", neededBy: "", expires: "",
});

/** The compose form as what `send_pitch` takes, or what to fix before paying to send it. */
export function pitchFrom(rows: PitchRows, now: number):
  { pitch: { client_npub: string; message: string; proposal: Proposal; expires_at: number } } | { problem: Said } {
  if (!rows.client.trim()) return { problem: { key: "pitch.needClient" } };
  if (!rows.title.trim()) return { problem: { key: "form.needTitle" } };
  const made = rubricFrom(rows.grades);
  if ("problem" in made) return made;
  const deposit = rows.deposit.trim() ? Number(rows.deposit.trim()) : 0;
  if (!Number.isInteger(deposit) || deposit < 0 || deposit > MAX_AHEAD_PCT) return { problem: { key: "pitch.badDeposit", vars: { max: MAX_AHEAD_PCT } } };
  const neededBy = rows.neededBy ? endOfDay(rows.neededBy) : 0;
  if (neededBy === null || (neededBy && neededBy <= now)) return { problem: { key: "form.needDay" } };
  const expires = rows.expires ? endOfDay(rows.expires) : 0;
  if (expires === null || (expires && expires <= now)) return { problem: { key: "pitch.badExpiry" } };
  return {
    pitch: {
      client_npub: rows.client.trim(), message: rows.message.trim(), expires_at: expires,
      proposal: {
        title: rows.title.trim(), brief: rows.brief.trim(), rubric: made.rubric, deposit_pct: deposit, needed_by: neededBy,
        deliverables: rows.deliverables.split("\n").map((d) => d.trim()).filter(Boolean),
      },
    },
  };
}

/** What a commission's form starts from when the client posts it from a pitch. */
export function formFromPitch(p: Proposal, now: number) {
  return {
    title: p.title,
    description: p.brief,
    rows: p.rubric.grades.map((g) => ({ name: g.name, sats: String(g.sats), criteria: g.criteria })),
    deposit: String(p.deposit_pct || ""),
    due: p.needed_by > now ? dayKeyOf(p.needed_by) : "",
    deliverables: p.deliverables.join("\n"),
  };
}

export const sendPitch = async (pitch: { client_npub: string; message: string; proposal: Proposal; expires_at: number }) =>
  (await ask<{ pitch: Pitch }>("send_pitch", { ...pitch })).pitch;
export const listPitches = async (role: "sent" | "received") => (await ask<{ pitches: Pitch[] }>("list_pitches", { role })).pitches;
export const getPitch = async (pitchId: string) => (await ask<{ pitch: Pitch }>("get_pitch", { pitch_id: pitchId })).pitch;
export const withdrawPitch = async (pitchId: string) => (await ask<{ pitch: Pitch }>("withdraw_pitch", { pitch_id: pitchId })).pitch;
export const declinePitch = async (pitchId: string, reason: string) =>
  (await ask<{ pitch: Pitch }>("decline_pitch", { pitch_id: pitchId, reason })).pitch;
