/**
 * The Studio: every commission you are the professional on, one group per client, with what has
 * arrived, what is due now and what is to come, the delivery dates ahead, and what waits on you.
 * Only commissions where you are the professional are shown; each client's stay in their own group.
 */

import { tourTarget, useTour } from "@tollbooth-dpyc/web/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Send, UserPen } from "lucide-react";
import CommissionRow from "../components/CommissionRow";
import { Person } from "../components/Person";
import RankLine from "../components/RankLine";
import Sats from "../components/Sats";
import Waiting from "../components/Waiting";
import { say, useT, type Translate } from "../i18n";
import type { MessageKey } from "../i18n/en";
import { booksOf, moneyOf, nextDueOf, nextMovesOf, totalOf, type ClientBook, type Money, type StudioMove } from "../lib/studio";
import { listTasks, type Task } from "../lib/tasks";
import { useProjectNames } from "../lib/useProjectNames";
import { dueText } from "../lib/when";

const TOTALS: { key: keyof Money; label: MessageKey }[] = [
  { key: "dueNow", label: "studio.dueNow" },
  { key: "upcoming", label: "studio.upcoming" },
  { key: "received", label: "studio.received" },
  { key: "held", label: "studio.held" },
];

const moveText = (t: Translate, m: StudioMove) =>
  m === "sign" || m === "payment" || m === "collect" ? t(`studio.move.${m}`) : t(`actions.${m}`);

function Totals({ money }: { money: Money }) {
  const t = useT();
  return (
    <dl className="studio-totals" {...tourTarget("studio.totals")}>
      {TOTALS.filter(({ key }) => key !== "held" || money.held > 0).map(({ key, label }) => (
        <div key={key} className={key === "dueNow" && money.dueNow > 0 ? "card panel studio-total studio-total-due" : "card panel studio-total"}>
          <dt className="muted text-sm">{t(label)}</dt>
          <dd><Sats sats={money[key]} big /></dd>
        </div>
      ))}
    </dl>
  );
}

/** Under a commission's row: what it has due now and when its next payment falls. */
function RowMoney({ task, now }: { task: Task; now: number }) {
  const t = useT();
  const money = moneyOf(task, now);
  const next = nextDueOf(task, now);
  if (!money.dueNow && next === null) return null;
  return (
    <p className="studio-row-money muted text-sm">
      {money.dueNow > 0 && <span className="studio-fact">{t("studio.dueNow")} <Sats sats={money.dueNow} /></span>}
      {next !== null && <span className="studio-fact">{t("studio.nextPayment", { when: say(t, dueText(next, now)) })}</span>}
    </p>
  );
}

function ClientGroup({ book, now, projects }: { book: ClientBook; now: number; projects: Map<string, string> }) {
  const t = useT();
  const row = (task: Task) => {
    const moves = nextMovesOf(task, now);
    return (
      <CommissionRow key={task.task_id} task={task} now={now} project={projects.get(task.project_id)}
        note={moves.length ? moveText(t, moves[0]) : undefined} after={<RowMoney task={task} now={now} />} />
    );
  };
  return (
    <section className="card panel grid gap-2 studio-client">
      <div className="studio-client-head">
        <h2 className="panel-title"><Person npub={book.client} /></h2>
        <RankLine npub={book.client} role="client" />
      </div>
      <p className="studio-client-facts muted text-sm">
        {book.waiting > 0 && <span className="needs-you">{t("studio.waiting", { count: book.waiting })}</span>}
        {book.deadline !== null && <span className="studio-fact">{t("studio.nextDelivery", { when: say(t, dueText(book.deadline, now)) })}</span>}
        {book.money.dueNow > 0 && <span className="studio-fact">{t("studio.dueNow")} <Sats sats={book.money.dueNow} /></span>}
        {book.money.received > 0 && <span className="studio-fact">{t("studio.received")} <Sats sats={book.money.received} /></span>}
      </p>
      {book.open.length > 0 && <ul className="row-list">{book.open.map(row)}</ul>}
      {book.finished.length > 0 && (
        <details className="studio-finished">
          <summary>{t("studio.finished", { count: book.finished.length })}</summary>
          <ul className="row-list">{book.finished.map(row)}</ul>
        </details>
      )}
    </section>
  );
}

export default function Studio() {
  const t = useT();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [problem, setProblem] = useState("");
  useTour("studio", { ready: !!tasks });
  const now = Math.floor(Date.now() / 1000);

  const load = useCallback(async () => {
    setProblem("");
    try {
      setTasks(await listTasks());
    } catch (e) {
      setProblem((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const books = useMemo(() => booksOf(tasks ?? [], now), [tasks, now]);
  const projects = useProjectNames(tasks);

  return (
    <div className="page grid gap-3">
      <div className="toolbar">
        <h1 className="page-title">{t("studio.title")}</h1>
        <div className="toolbar-actions">
          <Link to="/studio/pitches" className="chip"><Send size={16} aria-hidden />{t("studio.pitches")}</Link>
          <Link to="/studio/profile" className="chip"><UserPen size={16} aria-hidden />{t("studio.profile")}</Link>
          <button type="button" className="icon-btn" onClick={() => void load()} aria-label={t("actions.lookAgain")} title={t("actions.lookAgain")} {...tourTarget("studio.refresh")}>
            <RefreshCw size={18} aria-hidden />
          </button>
        </div>
      </div>
      <p className="muted">{t("studio.says")}</p>

      {problem && <p className="error">{problem}</p>}
      {!tasks && !problem && <div className="card panel"><Waiting heading={t("waiting.fetchingList")} /></div>}
      {books.length > 0 && <Totals money={totalOf(books)} />}
      {tasks && !books.length && (
        <section className="card panel grid gap-2">
          <p className="muted">{t("studio.empty")}</p>
          <p className="text-right"><Link to="/commissions" className="ent">{t("studio.openToYou")}</Link></p>
        </section>
      )}
      {books.length > 0 && (
        <div className="grid gap-3" {...tourTarget("studio.clients")}>
          {books.map((book) => <ClientGroup key={book.client} book={book} now={now} projects={projects} />)}
        </div>
      )}
    </div>
  );
}
