/**
 * An artist's profile as a client they invited reads it, with their rank and "Commission this
 * artist". Task Booth refuses anyone the artist did not invite in the words it uses for a profile
 * that does not exist, and this page says what it said.
 */

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import { isNpub } from "@tollbooth-dpyc/web";
import { NpubChip, useAppShell } from "@tollbooth-dpyc/web/react";
import { personHref } from "../components/Person";
import RankLine from "../components/RankLine";
import Sats from "../components/Sats";
import Waiting from "../components/Waiting";
import { say, useT } from "../i18n";
import { artistProfile, type ArtistProfile } from "../lib/artists";
import { newCommissionHref } from "../lib/cover";
import { dueText } from "../lib/when";

function Profile({ profile, now }: { profile: ArtistProfile; now: number }) {
  const t = useT();
  const free = profile.availability;
  return (
    <>
      <section className="card panel grid gap-2">
        {profile.headline && <h2 className="panel-title">{profile.headline}</h2>}
        <p className="artist-facts text-sm">
          <span className={`chip artist-status-${free.status}`}>{t(`artist.status.${free.status}`)}</span>
          {free.next_open_at > now && <span className="muted">{t("artist.openAgain", { when: say(t, dueText(free.next_open_at, now)) })}</span>}
          {free.note && <span className="muted">{free.note}</span>}
        </p>
        {profile.disciplines.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label={t("artist.disciplines")}>
            {profile.disciplines.map((d) => <li key={d} className="chip">{d}</li>)}
          </ul>
        )}
        {profile.about_work && <p className="whitespace-pre-line">{profile.about_work}</p>}
      </section>
      {profile.rate_card.length > 0 && (
        <section className="card panel grid gap-2">
          <h2 className="panel-title">{t("artist.rates")}</h2>
          <ul className="row-list">
            {profile.rate_card.map((r, i) => (
              <li key={i} className="artist-rate">
                <span className="artist-rate-label">{r.label}{r.note && <span className="muted text-sm"> · {r.note}</span>}</span>
                <span className="artist-rate-price"><Sats sats={r.sats} /> <span className="muted text-sm">{t(`artist.unit.${r.unit}`)}</span></span>
              </li>
            ))}
          </ul>
          <p className="muted text-sm">{t("artist.ratesHelp")}</p>
        </section>
      )}
      {profile.portfolio.length > 0 && (
        <section className="card panel grid gap-2">
          <h2 className="panel-title">{t("artist.portfolio")}</h2>
          <ul className="grid gap-2">
            {profile.portfolio.map((w, i) => (
              <li key={i}>
                <a href={w.url} target="_blank" rel="noopener noreferrer" className="ent inline-flex items-center gap-1">
                  {w.title}<ExternalLink size={14} aria-hidden />
                </a>
                {w.note && <span className="muted text-sm"> · {w.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function ArtistPage() {
  const t = useT();
  const { session } = useAppShell();
  const { npub = "" } = useParams();
  const valid = isNpub(npub);
  const yours = session.signedIn && session.npub === npub;
  const [profile, setProfile] = useState<ArtistProfile | null | undefined>(undefined);
  const [problem, setProblem] = useState("");
  const now = Math.floor(Date.now() / 1000);

  useEffect(() => {
    if (!valid) return;
    let live = true;
    setProfile(undefined);
    setProblem("");
    artistProfile(npub).then((p) => live && setProfile(p), (e: Error) => live && setProblem(e.message));
    return () => { live = false; };
  }, [npub, valid]);

  return (
    <div className="page grid gap-3">
      <div className="toolbar">
        <h1 className="page-title">{t("artist.page.title")}</h1>
        {yours && profile && (
          <div className="toolbar-actions">
            <Link to="/studio/profile" className="chip"><Pencil size={16} aria-hidden />{t("artist.edit")}</Link>
          </div>
        )}
      </div>
      {valid ? (
        <div className="artist-who">
          <NpubChip npub={npub} />
          <RankLine npub={npub} role="artist" />
          <Link to={personHref(npub)} className="ent text-sm">{t("artist.reputation")}</Link>
        </div>
      ) : <p className="error">{t("rep.notAnNpub")}</p>}
      {problem && <p className="card panel error">{problem}</p>}
      {valid && profile === undefined && !problem && <div className="card panel"><Waiting heading={t("artist.fetching")} /></div>}
      {profile === null && (
        <section className="card panel grid gap-2">
          <p className="muted">{t("artist.none")}</p>
          <p className="text-right"><Link to="/studio/profile" className="btn btn-go">{t("artist.writeIt")}</Link></p>
        </section>
      )}
      {profile && yours && <p className="muted">{t("artist.yours")}</p>}
      {profile && <Profile profile={profile} now={now} />}
      {profile && !yours && (
        <section className="card panel actions-row items-center">
          <span className="muted text-sm artist-commission-help">{t("artist.commissionHelp")}</span>
          <Link to={newCommissionHref("", { artist: npub })} className="btn btn-go"><Plus size={18} aria-hidden />{t("artist.commission")}</Link>
        </section>
      )}
    </div>
  );
}
