/**
 * One pitch, as its artist or its client reads it: the proposal, the note, when it stops being
 * open, and what each of them may do with it while it is.
 */

import { useState } from "react";
import { Link } from "react-router-dom";
import { Send, Undo2, X } from "lucide-react";
import { say, useT } from "../i18n";
import { newCommissionHref } from "../lib/cover";
import { declinePitch, withdrawPitch, type Pitch } from "../lib/pitches";
import { topSats } from "../lib/rubric";
import { dueText } from "../lib/when";
import { commissionHref, Person } from "./Person";
import RankLine from "./RankLine";
import Sats from "./Sats";

export default function PitchCard({ pitch, as, now, onChange }: {
  pitch: Pitch; as: "artist" | "client"; now: number; onChange: (p: Pitch) => void;
}) {
  const t = useT();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const p = pitch.proposal;
  const open = pitch.state === "sent";
  const other = as === "artist" ? pitch.client : pitch.artist;

  async function act(run: () => Promise<Pitch>) {
    setBusy(true);
    setProblem("");
    try {
      onChange(await run());
      setDeclining(false);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="card panel grid gap-2 pitch-card">
      <div className="pitch-head">
        <span className="row-title">{p.title}</span>
        <span className="pitch-price"><Sats sats={topSats(p.rubric)} /></span>
      </div>
      <p className="row-meta muted">
        <span className={`badge pitch-${pitch.state}`}>{t(`pitch.state.${pitch.state}`)}</span>
        <span className="pitch-who">{t(as === "artist" ? "pitch.to" : "pitch.from")} <Person npub={other} /></span>
        {open && <span>{t("pitch.openUntil", { when: say(t, dueText(pitch.expires_at, now)) })}</span>}
      </p>
      {as === "client" && <RankLine npub={pitch.artist} role="artist" />}
      {pitch.message && <p className="whitespace-pre-line">{pitch.message}</p>}
      <details className="pitch-terms">
        <summary>{t("pitch.proposal")}</summary>
        <div className="grid gap-2 pt-2">
          {p.brief && <p className="whitespace-pre-line">{p.brief}</p>}
          {p.deliverables.length > 0 && <ol className="pitch-list">{p.deliverables.map((d, i) => <li key={i}>{d}</li>)}</ol>}
          <ul className="row-list">
            {p.rubric.grades.map((g) => (
              <li key={g.name} className="artist-rate">
                <span className="artist-rate-label">{g.name}{g.criteria && <span className="muted text-sm"> · {g.criteria}</span>}</span>
                <span className="artist-rate-price"><Sats sats={g.sats} /></span>
              </li>
            ))}
          </ul>
          <p className="pitch-facts muted text-sm">
            {p.deposit_pct > 0 && <span>{t("pitch.deposit", { pct: p.deposit_pct })}</span>}
            {p.needed_by > 0 && <span>{t("list.due", { when: say(t, dueText(p.needed_by, now)) })}</span>}
          </p>
        </div>
      </details>
      {pitch.reason && <p className="muted text-sm">{t("pitch.reason")} {pitch.reason}</p>}
      {pitch.task_id && <p className="text-right"><Link to={commissionHref(pitch.task_id)} className="ent">{t("pitch.toCommission")}</Link></p>}
      {open && as === "client" && declining && (
        <label className="grid gap-1">
          <span className="label">{t("pitch.declineWhy")}</span>
          <input className="field" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </label>
      )}
      {open && (
        <div className="actions-row">
          {as === "artist" && (
            <button type="button" className="chip" disabled={busy} onClick={() => void act(() => withdrawPitch(pitch.pitch_id))}>
              <Undo2 size={16} aria-hidden />{t("pitch.withdraw")}
            </button>
          )}
          {as === "client" && (declining ? (
            <>
              <button type="button" className="chip" disabled={busy} onClick={() => setDeclining(false)}>{t("pitch.keep")}</button>
              <button type="button" className="chip" disabled={busy} onClick={() => void act(() => declinePitch(pitch.pitch_id, reason.trim()))}>
                <X size={16} aria-hidden />{t("pitch.declineNow")}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="chip" onClick={() => setDeclining(true)}><X size={16} aria-hidden />{t("pitch.decline")}</button>
              <Link to={newCommissionHref("", { pitch: pitch.pitch_id })} className="btn btn-go"><Send size={16} aria-hidden />{t("pitch.commission")}</Link>
            </>
          ))}
        </div>
      )}
      {problem && <p className="error text-right">{problem}</p>}
    </li>
  );
}
