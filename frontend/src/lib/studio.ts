/**
 * The Studio: the professional's lens on the commissions they are working, across every client.
 *
 * Pure functions over the list Task Booth gave (`list_tasks`). Only commissions where the caller
 * is the professional (`performer` in `your_roles`) are counted, so nothing a client posted
 * elsewhere, or an invitation not yet taken, ever reaches the Studio. Each client's commissions
 * stay in that client's own group.
 *
 * Money, in whole sats, from the professional's side:
 * - received: the deposit and milestones confirmed arrived, and the award once paid. Under escrow
 *   the Balance is what the escrow paid out to the professional (`escrow.paid.performer`).
 * - due now: what may be invoiced today and has not arrived: the deposit while the work is under
 *   way, each milestone from its date, the award while it is owed. Under escrow, the owed award
 *   less what the escrow already paid, or what is ready to collect (`escrow.to_collect.performer`).
 * - upcoming: milestones not yet due, and what the top grade would still pay on work not yet graded.
 * - held: sats an escrow holds for the job while funded or proposed, before it is split (`escrow.held_sats`).
 */

import { isFinished, movesFor, mySignatureDue, type Move } from "./moves.ts";
import { paymentsOf } from "./payments.ts";
import { topSats } from "./rubric.ts";
import type { Task } from "./tasks.ts";

/** The client a commission is for. */
export const clientOf = (task: Pick<Task, "purchaser">): string => task.purchaser;

/** Whether the caller is the professional on a commission. */
export const performs = (task: { your_roles: readonly string[] }): boolean => task.your_roles.includes("performer");

/** Only the commissions the caller is the professional on. */
export const studioTasks = <T extends Pick<Task, "your_roles">>(tasks: T[]): T[] => tasks.filter(performs);

export interface Money {
  received: number;
  dueNow: number;
  upcoming: number;
  held: number;
}

export const NO_MONEY: Money = { received: 0, dueNow: 0, upcoming: 0, held: 0 };

export const addMoney = (a: Money, b: Money): Money =>
  ({ received: a.received + b.received, dueNow: a.dueNow + b.dueNow, upcoming: a.upcoming + b.upcoming, held: a.held + b.held });

type Escrowed = Pick<Task, "escrow">;
const escrowPaid = (task: Escrowed) => task.escrow?.paid?.performer ?? 0;
const escrowToCollect = (task: Escrowed) => task.escrow?.to_collect?.performer ?? 0;
/** Held until two of three agree how it divides: once split, what is the professional's is to collect instead. */
const escrowHeld = (task: Escrowed) =>
  task.escrow?.state === "funded" || task.escrow?.state === "proposed" ? task.escrow.held_sats ?? 0 : 0;

/** One commission's money, from the professional's side, at `now` (Unix seconds). */
export function moneyOf(task: Task, now: number): Money {
  const rows = paymentsOf(task);
  const ahead = rows.filter((r) => r.payment.kind !== "award");
  const award = rows.find((r) => r.payment.kind === "award");
  const escrowed = !!task.escrow;

  let received = ahead.reduce((sum, r) => sum + (r.paidAt ? r.sats : 0), 0);
  received += escrowed ? escrowPaid(task) : award?.paidAt ? award.sats : 0;

  let dueNow = ahead.reduce((sum, r) => sum + (r.open && !r.paidAt && r.dueAt <= now ? r.sats : 0), 0);
  if (escrowed) dueNow += task.standing === "owed" ? Math.max(0, (award?.sats ?? 0) - escrowPaid(task)) : escrowToCollect(task);
  else if (award?.open && !award.paidAt) dueNow += award.sats;

  let upcoming = ahead.reduce((sum, r) => sum + (r.open && !r.paidAt && r.dueAt > now ? r.sats : 0), 0);
  if (!task.assessment && (task.standing === "claimed" || task.standing === "done")) {
    upcoming += Math.max(0, topSats(task.rubric) - ahead.reduce((sum, r) => sum + r.sats, 0));
  }
  return { received, dueNow, upcoming, held: escrowHeld(task) };
}

/** What waits on the professional: a move from `moves`, signing the offer, a payment to invoice or confirm, or escrow to collect. */
export type StudioMove = "sign" | "payment" | "collect" | Extract<Move, "mark_done" | "accept" | "appeal" | "confirm_paid" | "claim_cause">;

const PROFESSIONAL_MOVES: readonly Move[] = ["mark_done", "accept", "appeal", "confirm_paid", "claim_cause"];

/** Everything waiting on the professional, most pressing first. Releasing a claim is always possible, so it is not listed. */
export function nextMovesOf(task: Task, now: number): StudioMove[] {
  const moves: StudioMove[] = [];
  if (mySignatureDue(task) === "performer") moves.push("sign");
  for (const m of movesFor(task)) if (PROFESSIONAL_MOVES.includes(m)) moves.push(m as StudioMove);
  const due = paymentsOf(task).some((r) => r.payment.kind !== "award" && r.open && !r.paidAt && r.dueAt <= now);
  if (due) moves.push("payment");
  // Under escrow the Balance arrives by collecting it, which records the payment itself.
  if (escrowToCollect(task) > 0) return [...moves.filter((m) => m !== "confirm_paid"), "collect"];
  return moves;
}

/** The delivery date still ahead of the professional, or null once the work is delivered or over. */
export const deadlineOf = (task: Pick<Task, "standing" | "needed_by">): number | null =>
  task.standing === "claimed" ? task.needed_by : null;

/** The next payment date still to come, or null. */
export function nextDueOf(task: Task, now: number): number | null {
  const dates = paymentsOf(task).filter((r) => r.open && !r.paidAt && r.dueAt > now).map((r) => r.dueAt);
  return dates.length ? Math.min(...dates) : null;
}

export interface ClientBook {
  client: string;
  /** The commissions still open, soonest delivery first. */
  open: Task[];
  finished: Task[];
  money: Money;
  /** How many open commissions wait on the professional. */
  waiting: number;
  /** The soonest delivery date among the open ones, or null. */
  deadline: number | null;
}

/**
 * The professional's commissions in one group per client: clients with something waiting on
 * you first, then by the soonest delivery date, then those with only finished work.
 */
export function booksOf(tasks: Task[], now: number): ClientBook[] {
  const byClient = new Map<string, Task[]>();
  for (const t of studioTasks(tasks)) byClient.set(clientOf(t), [...(byClient.get(clientOf(t)) ?? []), t]);
  const books = [...byClient.entries()].map(([client, rows]): ClientBook => {
    const open = rows.filter((t) => !isFinished(t)).sort((a, b) => a.needed_by - b.needed_by || a.task_id.localeCompare(b.task_id));
    const deadlines = open.map(deadlineOf).filter((d): d is number => d !== null);
    return {
      client,
      open,
      finished: rows.filter(isFinished).sort((a, b) => b.needed_by - a.needed_by),
      money: rows.map((t) => moneyOf(t, now)).reduce(addMoney, NO_MONEY),
      waiting: open.filter((t) => nextMovesOf(t, now).length > 0).length,
      deadline: deadlines.length ? Math.min(...deadlines) : null,
    };
  });
  const far = Number.MAX_SAFE_INTEGER;
  return books.sort((a, b) =>
    Number(b.waiting > 0) - Number(a.waiting > 0)
    || Number(b.open.length > 0) - Number(a.open.length > 0)
    || (a.deadline ?? far) - (b.deadline ?? far)
    || a.client.localeCompare(b.client));
}

/** Every client's money together. */
export const totalOf = (books: ClientBook[]): Money => books.map((b) => b.money).reduce(addMoney, NO_MONEY);
