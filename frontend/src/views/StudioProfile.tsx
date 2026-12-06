/**
 * Your artist profile: what you show clients of your work, and who may read it. Task Booth never
 * lists it; you name the npubs who may. Name and picture come from your Nostr profile.
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Plus, Trash2 } from "lucide-react";
import { NpubListField, useAppShell } from "@tollbooth-dpyc/web/react";
import Waiting from "../components/Waiting";
import { say, useT } from "../i18n";
import {
  artistHref, AVAILABILITY, LISTINGS, MAX_DISCIPLINES, MAX_PORTFOLIO, MAX_RATES, MAX_VIEWERS, ownArtistProfile, profileFrom,
  RATE_UNITS, rowsOf, saveArtistProfile, type ProfileRows, type RateUnit,
} from "../lib/artists";

const LOOK = { inputClassName: "field font-mono text-sm", buttonClassName: "chip" };

export default function StudioProfile() {
  const t = useT();
  const { session } = useAppShell();
  const [rows, setRows] = useState<ProfileRows | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let live = true;
    ownArtistProfile().then((p) => live && setRows(rowsOf(p)), (e: Error) => live && setProblem(e.message));
    return () => { live = false; };
  }, []);

  const change = (patch: Partial<ProfileRows>) => { setSaved(false); setRows((r) => (r ? { ...r, ...patch } : r)); };
  const own = session.signedIn ? session.npub : "";
  const link = own ? `${location.origin}${artistHref(own)}` : "";

  async function save() {
    if (!rows) return;
    const made = profileFrom(rows);
    if ("problem" in made) return setProblem(say(t, made.problem));
    setBusy(true);
    setProblem("");
    try {
      await saveArtistProfile(made.profile);
      setSaved(true);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page grid gap-3">
      <div className="toolbar">
        <h1 className="page-title">{t("artist.edit.title")}</h1>
        <div className="toolbar-actions">
          <Link to="/studio" className="chip"><ArrowLeft size={16} aria-hidden />{t("studio.title")}</Link>
        </div>
      </div>
      <p className="muted">{t("artist.edit.says")}</p>
      {!rows && !problem && <div className="card panel"><Waiting heading={t("artist.fetching")} /></div>}
      {rows && (
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <section className="card panel grid gap-3">
            <label className="grid gap-1">
              <span className="label">{t("artist.headline")}</span>
              <input className="field" value={rows.headline} maxLength={120} onChange={(e) => change({ headline: e.target.value })}
                placeholder={t("artist.headlinePlaceholder")} />
            </label>
            <label className="grid gap-1">
              <span className="label">{t("artist.disciplines")}</span>
              <input className="field" value={rows.disciplines} onChange={(e) => change({ disciplines: e.target.value })} />
              <span className="muted text-sm">{t("artist.disciplinesHelp", { max: MAX_DISCIPLINES })}</span>
            </label>
            <label className="grid gap-1">
              <span className="label">{t("artist.about")}</span>
              <textarea className="field" rows={5} value={rows.about} maxLength={2000} onChange={(e) => change({ about: e.target.value })} />
            </label>
          </section>

          <section className="card panel grid gap-2">
            <h2 className="panel-title">{t("artist.rates")}</h2>
            <p className="muted text-sm">{t("artist.ratesHelp")}</p>
            {rows.rates.map((rate, i) => {
              const set = (patch: Partial<typeof rate>) => change({ rates: rows.rates.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
              return (
                <div key={i} className="grade-card">
                  <div className="grade-card-head">
                    <input className="field" value={rate.label} maxLength={80} onChange={(e) => set({ label: e.target.value })}
                      placeholder={t("artist.rateLabel")} aria-label={t("artist.rateLabel")} />
                    <input className="field num text-right sats-field" value={rate.sats} inputMode="numeric" onChange={(e) => set({ sats: e.target.value })}
                      placeholder="sats" aria-label="sats" />
                    <button type="button" className="icon-btn" onClick={() => change({ rates: rows.rates.filter((_, j) => j !== i) })}
                      aria-label={t("artist.removeRate")} title={t("artist.removeRate")}><Trash2 size={16} aria-hidden /></button>
                  </div>
                  <div className="artist-row-foot">
                    <select className="field" value={rate.unit} onChange={(e) => set({ unit: e.target.value as RateUnit })} aria-label={t("artist.unitLabel")}>
                      {RATE_UNITS.map((u) => <option key={u} value={u}>{t(`artist.unit.${u}`)}</option>)}
                    </select>
                    <input className="field" value={rate.note} maxLength={200} onChange={(e) => set({ note: e.target.value })}
                      placeholder={t("artist.rateNote")} aria-label={t("artist.rateNote")} />
                  </div>
                </div>
              );
            })}
            {rows.rates.length < MAX_RATES && (
              <p className="text-right">
                <button type="button" className="chip" onClick={() => change({ rates: [...rows.rates, { label: "", unit: "piece", sats: "", note: "" }] })}>
                  <Plus size={16} aria-hidden />{t("artist.addRate")}
                </button>
              </p>
            )}
          </section>

          <section className="card panel grid gap-2">
            <h2 className="panel-title">{t("artist.availability")}</h2>
            <div className="flex flex-wrap gap-2">
              {AVAILABILITY.map((s) => (
                <button key={s} type="button" className={rows.status === s ? "chip chip-on" : "chip"} aria-pressed={rows.status === s}
                  onClick={() => change({ status: s })}>{t(`artist.status.${s}`)}</button>
              ))}
            </div>
            <div className="artist-row-foot">
              <label className="grid gap-1">
                <span className="label">{t("artist.nextOpen")}</span>
                <input type="date" className="field" value={rows.nextOpen} onChange={(e) => change({ nextOpen: e.target.value })} />
              </label>
              <label className="grid gap-1">
                <span className="label">{t("artist.freeNote")}</span>
                <input className="field" value={rows.freeNote} maxLength={200} onChange={(e) => change({ freeNote: e.target.value })} />
              </label>
            </div>
          </section>

          <section className="card panel grid gap-2">
            <h2 className="panel-title">{t("artist.portfolio")}</h2>
            <p className="muted text-sm">{t("artist.portfolioHelp")}</p>
            {rows.works.map((work, i) => {
              const set = (patch: Partial<typeof work>) => change({ works: rows.works.map((w, j) => (j === i ? { ...w, ...patch } : w)) });
              return (
                <div key={i} className="grade-card">
                  <div className="artist-row-head">
                    <input className="field" value={work.title} maxLength={120} onChange={(e) => set({ title: e.target.value })}
                      placeholder={t("artist.workTitle")} aria-label={t("artist.workTitle")} />
                    <button type="button" className="icon-btn" onClick={() => change({ works: rows.works.filter((_, j) => j !== i) })}
                      aria-label={t("artist.removeWork")} title={t("artist.removeWork")}><Trash2 size={16} aria-hidden /></button>
                  </div>
                  <input className="field" value={work.url} maxLength={500} onChange={(e) => set({ url: e.target.value })}
                    placeholder="https://" aria-label="https://" inputMode="url" autoCapitalize="none" spellCheck={false} />
                  <input className="field" value={work.note} maxLength={200} onChange={(e) => set({ note: e.target.value })}
                    placeholder={t("artist.workNote")} aria-label={t("artist.workNote")} />
                </div>
              );
            })}
            {rows.works.length < MAX_PORTFOLIO && (
              <p className="text-right">
                <button type="button" className="chip" onClick={() => change({ works: [...rows.works, { title: "", url: "", note: "" }] })}>
                  <Plus size={16} aria-hidden />{t("artist.addWork")}
                </button>
              </p>
            )}
          </section>

          <section className="card panel grid gap-2">
            <h2 className="panel-title">{t("artist.listing")}</h2>
            <div className="flex flex-wrap gap-2">
              {LISTINGS.map((l) => (
                <button key={l} type="button" className={rows.listing === l ? "chip chip-on" : "chip"} aria-pressed={rows.listing === l}
                  onClick={() => change({ listing: l })}>{t(`artist.listing.${l}`)}</button>
              ))}
            </div>
            <p className="muted text-sm">{t(`artist.listingHelp.${rows.listing}`)}</p>
            {rows.listing === "invite" && (
              <>
                <div className="grid gap-1">
                  <span className="label">{t("artist.viewers")}</span>
                  <NpubListField value={rows.viewers} onChange={(viewers) => change({ viewers })} label={t("artist.viewers")} max={MAX_VIEWERS}
                    ownNpub={own || undefined} look={LOOK} />
                </div>
                {link && (
                  <label className="grid gap-1">
                    <span className="label">{t("artist.yourLink")}</span>
                    <input className="field font-mono text-sm" value={link} readOnly onFocus={(e) => e.target.select()} />
                    <span className="muted text-sm">{t("artist.linkHelp")}</span>
                  </label>
                )}
              </>
            )}
          </section>

          <div className="card panel actions-row justify-end">
            {own && <Link to={artistHref(own)} className="chip">{t("artist.page.title")}</Link>}
            <button type="submit" className="btn btn-go" disabled={busy}>
              {saved ? <><Check size={18} aria-hidden />{t("artist.saved")}</> : t("artist.save")}
            </button>
          </div>
        </form>
      )}
      {problem && <p className="error text-right">{problem}</p>}
    </div>
  );
}
