/**
 * Every payment a commission makes, in order, as Task Booth keeps them: the deposit on claim,
 * each milestone on its date, and the graded award less what was paid ahead. Pure: the
 * commission's Payments panel draws these rows, and the Studio adds them up.
 */

import { shareOf } from "./money.ts";
import { topSats } from "./rubric.ts";
import type { Deposit, Milestone, Payment, Task } from "./tasks.ts";

export type Payable = Pick<Task, "rubric" | "performer" | "standing" | "deposit_pct" | "deposit" | "milestones" | "assessment" | "paid_at">;

export interface PaymentRow {
  payment: Payment;
  sats: number;
  /** When it may be asked for; 0 for at once. */
  dueAt: number;
  paidAt: number | null;
  /** It can be invoiced and confirmed now, from where the commission stands. */
  open: boolean;
  /** What the commission keeps for it: the deposit or the milestone; nothing for the award. */
  kept?: Deposit | Milestone;
}

export function paymentsOf(task: Payable): PaymentRow[] {
  const top = topSats(task.rubric);
  const claimed = !!task.performer;
  const working = task.standing === "claimed" || task.standing === "done";
  const rows: PaymentRow[] = [];
  if (task.deposit_pct > 0) {
    const d = task.deposit;
    rows.push({
      payment: { kind: "deposit" }, sats: d?.sats ?? shareOf(top, task.deposit_pct), dueAt: 0,
      paidAt: d?.paid_at ?? null, open: claimed && !!d && working, ...(d ? { kept: d } : {}),
    });
  }
  task.milestones.forEach((m, index) => rows.push({
    payment: { kind: "milestone", index }, sats: m.sats ?? shareOf(top, m.pct), dueAt: m.due_at,
    paidAt: m.paid_at ?? null, open: claimed && working, kept: m,
  }));
  const graded = task.assessment;
  if (graded) {
    rows.push({ payment: { kind: "award" }, sats: graded.sats, dueAt: 0, paidAt: task.paid_at ?? null, open: task.standing === "owed" });
  }
  return rows;
}
