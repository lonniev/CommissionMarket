/**
 * Your pitches: offer one client a commission, and see what became of the ones you sent. Only you
 * and that client read a pitch; they accept by posting a commission from it, which is for you alone.
 */

import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Plus, Send } from "lucide-react";
import { NpubField, useAppShell } from "@tollbooth-dpyc/web/react";
import GradeCards from "../components/GradeCards";
import PitchList from "../components/PitchList";
import RankLine from "../components/RankLine";
import { say, useT } from "../i18n";
import { MAX_AHEAD_PCT } from "../lib/money";
import { blankPitch, MAX_OPEN, pitchFrom, sendPitch, type PitchRows } from "../lib/pitches";
import { MAX_GRADES, starterRows } from "../lib/rubric";
import { dayFrom } from "../lib/when";

const LOOK = { inputClassName: "field font-mono text-sm", buttonClassName: "chip" };

function Compose({ onSent }: { onSent: () => void }) {
  const t = useT();
  const { session } = useAppShell();
  const [rows, setRows] = useState<PitchRows>(() => blankPitch(starterRows(t)));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const now = Math.floor(Date.now() / 1000);
  const change = (patch: Partial<PitchRows>) => setRows((r) => ({ ...r, ...patch }));

  async function send() {
    const made = pitchFrom(rows, now);
    if ("problem" in made) return setProblem(say(t, made.problem));
    setBusy(true);
    setProblem("");
    try {
      await sendPitch(made.pitch);
      setRows(blankPitch(starterRows(t)));
      onSent();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card panel grid gap-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <h2 className="panel-title">{t("pitch.new")}</h2>
      <p className="muted text-sm">{t("pitch.newSays", { max: MAX_OPEN })}</p>
      <div className="grid gap-1">
        <span className="label">{t("pitch.client")}</span>
        <NpubField value={rows.client} onChange={(client) => change({ client })} label={t("pitch.client")} look={LOOK} />
        {rows.client.trim() && rows.client.trim() !== (session.signedIn ? session.npub : "") && <RankLine npub={rows.client.trim()} role="client" />}
      </div>
      <label className="grid gap-1">
        <span className="label">{t("pitch.message")}</span>
        <textarea className="field" rows={3} maxLength={2000} value={rows.message} onChange={(e) => change({ message: e.target.value })} />
      </label>
      <label className="grid gap-1">
        <span className="label">{t("form.title")}</span>
        <input className="field" value={rows.title} maxLength={190} onChange={(e) => change({ title: e.target.value })} placeholder={t("form.titlePlaceholder")} />
      </label>
      <label className="grid gap-1">
        <span className="label">{t("form.description")}</span>
        <textarea className="field" rows={5} maxLength={4000} value={rows.brief} onChange={(e) => change({ brief: e.target.value })} />
      </label>
      <label className="grid gap-1">
        <span className="label">{t("cover.deliverables")}</span>
        <textarea className="field" rows={3} value={rows.deliverables} onChange={(e) => change({ deliverables: e.target.value })}
          placeholder={t("cover.deliverablesPlaceholder")} />
        <span className="muted text-sm">{t("pitch.oneALine")}</span>
      </label>
      <div className="grid gap-2">
        <span className="label">{t("form.grades")}</span>
        <GradeCards rows={rows.grades} onChange={(grades) => change({ grades })} />
        {rows.grades.length < MAX_GRADES && (
          <p className="text-right">
            <button type="button" className="chip" onClick={() => change({ grades: [...rows.grades, { name: "", sats: "", criteria: "" }] })}>
              <Plus size={16} aria-hidden />{t("form.addGrade")}
            </button>
          </p>
        )}
      </div>
      <div className="pitch-when">
        <label className="grid gap-1">
          <span className="label">{t("pitch.depositLabel", { max: MAX_AHEAD_PCT })}</span>
          <input className="field num text-right" inputMode="numeric" value={rows.deposit} maxLength={2} onChange={(e) => change({ deposit: e.target.value })} />
        </label>
        <label className="grid gap-1">
          <span className="label">{t("form.neededBy")}</span>
          <input type="date" className="field" value={rows.neededBy} min={dayFrom(now, 1)} onChange={(e) => change({ neededBy: e.target.value })} />
        </label>
        <label className="grid gap-1">
          <span className="label">{t("pitch.expires")}</span>
          <input type="date" className="field" value={rows.expires} min={dayFrom(now, 1)} max={dayFrom(now, 90)} onChange={(e) => change({ expires: e.target.value })} />
        </label>
      </div>
      <p className="muted text-sm">{t("pitch.whenHelp")}</p>
      <div className="actions-row">
        <button type="submit" className="btn btn-go" disabled={busy}><Send size={18} aria-hidden />{t("pitch.send")}</button>
      </div>
      {problem && <p className="error text-right">{problem}</p>}
    </form>
  );
}

export default function StudioPitches() {
  const t = useT();
  const [fresh, setFresh] = useState(0);
  return (
    <div className="page grid gap-3">
      <div className="toolbar">
        <h1 className="page-title">{t("pitch.title")}</h1>
        <div className="toolbar-actions">
          <Link to="/studio" className="chip"><ArrowLeft size={16} aria-hidden />{t("studio.title")}</Link>
        </div>
      </div>
      <p className="muted">{t("pitch.says")}</p>
      <Compose onSent={() => setFresh((n) => n + 1)} />
      <section className="grid gap-3">
        <h2 className="panel-title">{t("pitch.sent")}</h2>
        <PitchList role="sent" fresh={fresh} />
      </section>
    </div>
  );
}
