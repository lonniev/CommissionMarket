/** The pitches you sent or received, newest first, read when shown. */

import { useCallback, useEffect, useState } from "react";
import Waiting from "./Waiting";
import { useT } from "../i18n";
import { listPitches, type Pitch } from "../lib/pitches";
import PitchCard from "./PitchCard";

export default function PitchList({ role, fresh = 0 }: { role: "sent" | "received"; fresh?: number }) {
  const t = useT();
  const [pitches, setPitches] = useState<Pitch[] | null>(null);
  const [problem, setProblem] = useState("");
  const now = Math.floor(Date.now() / 1000);

  const load = useCallback(async () => {
    setProblem("");
    try {
      setPitches(await listPitches(role));
    } catch (e) {
      setProblem((e as Error).message);
    }
  }, [role]);
  useEffect(() => { void load(); }, [load, fresh]);

  const changed = (p: Pitch) => setPitches((list) => (list ?? []).map((x) => (x.pitch_id === p.pitch_id ? p : x)));
  return (
    <>
      {problem && <p className="error">{problem}</p>}
      {!pitches && !problem && <Waiting heading={t("pitch.fetching")} />}
      {pitches && !pitches.length && <p className="muted">{t(role === "sent" ? "pitch.noneSent" : "pitch.noneReceived")}</p>}
      {pitches && pitches.length > 0 && (
        <ul className="grid gap-3">
          {pitches.map((p) => <PitchCard key={p.pitch_id} pitch={p} as={role === "sent" ? "artist" : "client"} now={now} onChange={changed} />)}
        </ul>
      )}
    </>
  );
}
