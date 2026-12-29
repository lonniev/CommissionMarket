import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import CommissionForm from "../components/CommissionForm";
import ProjectPicker from "../components/ProjectPicker";
import Waiting from "../components/Waiting";
import { useT } from "../i18n";
import { getProject, type Project } from "../lib/orgs";
import { getPitch, type Pitch } from "../lib/pitches";
import { sourceRefOf, sourceTitleOf } from "../lib/sourceRef";

/**
 * A new commission, filed in the Project `?project=` names and started from its circle and terms; without one, pick it first.
 * `?artist=` writes it for that one artist instead of the circle ("Commission this artist"); `?pitch=` posts it from a
 * pitch sent to you, starting from its proposal, for the pitch's artist alone.
 */
export default function NewCommission() {
  const [params] = useSearchParams();
  const projectId = params.get("project") ?? "";
  const artist = params.get("artist") ?? "";
  const pitchId = params.get("pitch") ?? "";
  const ref = sourceRefOf(params.get("ref"));
  const title = sourceTitleOf(params.get("title"));
  const t = useT();
  const [project, setProject] = useState<Project | null>(null);
  const [pitch, setPitch] = useState<Pitch | null>(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (projectId) getProject(projectId).then(setProject, (e: Error) => setProblem(e.message));
  }, [projectId]);
  useEffect(() => {
    if (projectId && pitchId) getPitch(pitchId).then(setPitch, (e: Error) => setProblem(e.message));
  }, [projectId, pitchId]);

  if (!projectId) return <ProjectPicker from={{ artist, pitch: pitchId, ref, title }} />;
  if (problem) return <div className="page"><p className="card panel error">{problem}</p></div>;
  if (!project || (pitchId && !pitch)) return <div className="page"><div className="card panel"><Waiting heading={t("waiting.fetchingProject")} /></div></div>;
  return <CommissionForm filing={{ project, artist, pitch: pitch ?? undefined, ref, title }} />;
}
