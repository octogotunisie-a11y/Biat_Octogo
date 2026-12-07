"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { TRAINING_STATUS_META, fmtTime } from "@/shared/format";
import { Btn, Card, ConfirmModal, Empty, Loading, Notice, PageHeader, Segmented, useToast } from "@/components/ui";
import { SessionModal, type SessionDraft } from "@/components/session-modal";
import type { ConflictItem } from "@/components/conflicts";

type View = "mois" | "semaine" | "jour" | "liste";

export type AgendaSession = {
  id: string;
  trainingId: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string | null;
  status: string;
  notes: string | null;
  trainerId: string | null;
  trainerName: string | null;
  title: string;
  companyId: string | null;
  companyName: string | null;
  participantsCount: number;
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const mondayOf = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (x.getDay() + 6) % 7;
  return addDays(x, -diff);
};
const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function chipClass(status: string) {
  if (status === "confirmee") return "green";
  if (status === "en_cours") return "orange";
  if (status === "terminee" || status === "annulee" || status === "brouillon") return "grey";
  return "";
}

/** Agenda : vues mois / semaine / jour / liste, glisser-déposer pour déplacer, contrôle des conflits. */
export default function AgendaPage() {
  const router = useRouter();
  const toast = useToast();
  const [view, setView] = useState<View>("mois");
  const [cursor, setCursor] = useState<Date>(() => new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
  const [status, setStatus] = useState("");
  const [trainerId, setTrainerId] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [modal, setModal] = useState<{ open: boolean; draft: SessionDraft | null }>({ open: false, draft: null });
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{ session: AgendaSession; date: string; conflicts: ConflictItem[] } | null>(null);
  const [moving, setMoving] = useState(false);

  // Plage affichée selon la vue
  const range = useMemo(() => {
    if (view === "mois") {
      const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      const start = mondayOf(first);
      return { from: start, to: addDays(start, 41) };
    }
    if (view === "semaine") {
      const start = mondayOf(cursor);
      return { from: start, to: addDays(start, 6) };
    }
    if (view === "jour") return { from: cursor, to: cursor };
    return { from: cursor, to: addDays(cursor, 60) };
  }, [view, cursor]);

  const params = new URLSearchParams({ from: iso(range.from), to: iso(range.to) });
  if (status) params.set("status", status);
  if (trainerId) params.set("trainerId", trainerId);
  if (companyId) params.set("companyId", companyId);
  const { data, error, loading, reload } = useApi<{ sessions: AgendaSession[] }>(`/sessions?${params.toString()}`);
  const trainers = useApi<{ trainers: { id: string; firstName: string; lastName: string }[] }>("/trainers");
  const companies = useApi<{ companies: { id: string; name: string }[] }>("/companies");
  const sessions = data?.sessions ?? [];

  useEffect(() => {
    if (window.location.search.includes("new=1")) setModal({ open: true, draft: null });
  }, []);

  const label = useMemo(() => {
    if (view === "mois") return cursor.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    if (view === "semaine") return `Semaine du ${range.from.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} au ${range.to.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}`;
    if (view === "jour") return cursor.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    return `À partir du ${cursor.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;
  }, [view, cursor, range]);

  const shift = (dir: -1 | 1) => {
    if (view === "mois") setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1));
    else if (view === "semaine") setCursor(addDays(cursor, 7 * dir));
    else setCursor(addDays(cursor, dir * (view === "liste" ? 30 : 1)));
  };

  const doMove = async (session: AgendaSession, date: string, force: boolean) => {
    setMoving(true);
    try {
      await api.patch(`/sessions/${session.id}`, { date, force });
      toast.success(`Session déplacée au ${new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.`);
      setPendingMove(null);
      reload();
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409) {
        setPendingMove({ session, date, conflicts: ((err.details as { conflicts?: ConflictItem[] })?.conflicts) ?? [] });
      } else {
        toast.error(err.message);
      }
    } finally {
      setMoving(false);
    }
  };

  const onDropDay = (date: string, sessionId: string) => {
    const s = sessions.find((x) => x.id === sessionId);
    setDragOver(null);
    if (!s || s.date === date) return;
    doMove(s, date, false);
  };

  const openEdit = (s: AgendaSession) =>
    setModal({
      open: true,
      draft: { id: s.id, trainingId: s.trainingId, date: s.date, startTime: fmtTime(s.startTime), endTime: fmtTime(s.endTime), trainerId: s.trainerId, location: s.location, status: s.status, notes: s.notes },
    });

  const openCreate = (date?: string) => setModal({ open: true, draft: date ? { date } : null });

  const chip = (s: AgendaSession, compact = true) => (
    <button
      key={s.id}
      className={`cal-event ${chipClass(s.status)}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", s.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={(e) => {
        e.stopPropagation();
        openEdit(s);
      }}
      title={`${s.title} · ${fmtTime(s.startTime)}–${fmtTime(s.endTime)}${s.trainerName ? ` · ${s.trainerName}` : ""}${s.location ? ` · ${s.location}` : ""}`}
      style={s.status === "annulee" ? { textDecoration: "line-through" } : undefined}
    >
      {compact ? `${fmtTime(s.startTime)} ${s.title}` : s.title}
    </button>
  );

  const dayTargetProps = (date: string) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(date);
    },
    onDragLeave: () => setDragOver((d) => (d === date ? null : d)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      onDropDay(date, e.dataTransfer.getData("text/plain"));
    },
  });

  const todayIso = iso(new Date());

  return (
    <div className="stack" style={{ gap: 18 }}>
      <style>{`
        .agenda-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .agenda-nav { display: inline-flex; align-items: center; gap: 6px; }
        .agenda-label { font-weight: 720; color: var(--navy); font-size: 17px; text-transform: capitalize; min-width: 230px; text-align: center; }
        .day-cell-btn { all: unset; cursor: pointer; }
        .agenda-list-row td { vertical-align: top; }
        .hide-sm-inline { display: inline; }
        @media (max-width: 760px) { .agenda-label { min-width: 0; } .hide-sm-inline { display: none; } }
      `}</style>

      <PageHeader
        eyebrow="Planning"
        title="Agenda des formations"
        subtitle="Vue mensuelle, hebdomadaire, journalière ou liste chronologique. Glissez une session sur une autre date pour la déplacer ; les conflits sont vérifiés avant confirmation."
        actions={<Btn variant="primary" icon={Plus} onClick={() => openCreate()}>Nouvelle session</Btn>}
      />

      <Card pad={false}>
        <div className="agenda-toolbar" style={{ padding: 16, borderBottom: "1px solid var(--line-2)" }}>
          <div className="agenda-nav">
            <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => shift(-1)} aria-label="Précédent"><ChevronLeft size={16} /></button>
            <button className="btn btn-secondary btn-sm" onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()))}>Aujourd'hui</button>
            <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => shift(1)} aria-label="Suivant"><ChevronRight size={16} /></button>
          </div>
          <div className="agenda-label">{label}</div>
          <div style={{ marginLeft: "auto" }}>
            <Segmented<View>
              value={view}
              onChange={setView}
              options={[
                { value: "mois", label: "Mois" },
                { value: "semaine", label: "Semaine" },
                { value: "jour", label: "Jour" },
                { value: "liste", label: "Liste" },
              ]}
            />
          </div>
        </div>
        <div className="toolbar" style={{ padding: "14px 16px", marginBottom: 0 }}>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrer par statut">
            <option value="">Tous les statuts</option>
            {Object.entries(TRAINING_STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select className="select" value={trainerId} onChange={(e) => setTrainerId(e.target.value)} aria-label="Filtrer par formateur">
            <option value="">Tous les formateurs</option>
            {(trainers.data?.trainers ?? []).map((t) => <option key={t.id} value={t.id}>{t.firstName} {t.lastName}</option>)}
          </select>
          <select className="select" value={companyId} onChange={(e) => setCompanyId(e.target.value)} aria-label="Filtrer par entreprise">
            <option value="">Toutes les entreprises</option>
            {(companies.data?.companies ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <div className="legend" style={{ marginLeft: "auto" }}>
            <span><i style={{ background: "#1b3a6b" }} /> Planifiée</span>
            <span><i style={{ background: "#0e9f6e" }} /> Confirmée / terminée</span>
            <span><i style={{ background: "#e85d25" }} /> En cours</span>
            <span><i style={{ background: "#94a3b8" }} /> Brouillon / annulée</span>
          </div>
        </div>

        {error && <div style={{ padding: 16 }}><Notice tone="danger">{error}</Notice></div>}
        {loading && !data && <Loading label="Chargement du planning…" />}

        {data && view === "mois" && (
          <div style={{ padding: "0 0 8px" }}>
            <div className="cal-head">
              {WEEKDAYS.map((d) => <div key={d}>{d}</div>)}
            </div>
            <div className="cal-grid">
              {Array.from({ length: 42 }, (_, i) => addDays(range.from, i)).map((day) => {
                const key = iso(day);
                const inMonth = day.getMonth() === cursor.getMonth();
                const dayList = sessions.filter((s) => s.date === key);
                return (
                  <div
                    key={key}
                    className={`cal-cell ${inMonth ? "" : "muted"} ${key === todayIso ? "today" : ""} ${dragOver === key ? "drop-target" : ""}`}
                    {...dayTargetProps(key)}
                  >
                    <button className="cal-day day-cell-btn" onClick={() => openCreate(key)} title="Planifier une session ce jour">
                      {day.getDate()}
                    </button>
                    {dayList.slice(0, 3).map((s) => chip(s))}
                    {dayList.length > 3 && (
                      <button className="cal-more day-cell-btn" onClick={() => { setView("jour"); setCursor(day); }}>+ {dayList.length - 3} autre(s)</button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {data && view === "semaine" && (
          <div className="grid" style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0 }}>
            {Array.from({ length: 7 }, (_, i) => addDays(range.from, i)).map((day, i) => {
              const key = iso(day);
              const list = sessions.filter((s) => s.date === key);
              return (
                <div key={key} className={`week-col ${dragOver === key ? "cal-cell drop-target" : ""}`} {...dayTargetProps(key)}>
                  <button className="cal-day day-cell-btn" style={{ marginBottom: 8, background: key === todayIso ? "var(--orange)" : undefined, color: key === todayIso ? "#fff" : undefined }} onClick={() => openCreate(key)}>
                    {WEEKDAYS[i]} {day.getDate()}
                  </button>
                  {list.length === 0 && <div className="small-muted" style={{ fontSize: 12 }}>Aucune session</div>}
                  {list.map((s) => chip(s, false))}
                </div>
              );
            })}
          </div>
        )}

        {data && view === "jour" && (
          <div style={{ padding: 16 }}>
            {sessions.length === 0 ? (
              <Empty icon={CalendarDays} title="Aucune session ce jour" text="Planifiez une session pour cette date." action={<Btn variant="primary" icon={Plus} onClick={() => openCreate(iso(cursor))}>Planifier une session</Btn>} />
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                {sessions.sort((a, b) => a.startTime.localeCompare(b.startTime)).map((s) => (
                  <div key={s.id} className="card card-pad card-hover" style={{ display: "flex", gap: 16, alignItems: "center", cursor: "pointer", padding: 16 }} onClick={() => openEdit(s)}>
                    <div className="date-chip" style={{ width: 88 }}>
                      <b className="mono" style={{ fontSize: 15 }}>{fmtTime(s.startTime)}</b>
                      <span>{fmtTime(s.endTime)}</span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="strong" style={{ fontSize: 15 }}>{s.title}</div>
                      <div className="small-muted">
                        {[s.trainerName, s.location, `${s.participantsCount} participant(s)`, s.companyName].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    <span className={`badge badge-${TRAINING_STATUS_META[s.status]?.tone ?? "neutral"}`}>{TRAINING_STATUS_META[s.status]?.label ?? s.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {data && view === "liste" && (
          <div className="table-wrap" style={{ maxHeight: 620, overflow: "auto" }}>
            <table className="tbl">
              <thead>
                <tr><th>Date</th><th>Horaires</th><th>Formation</th><th>Formateur</th><th>Lieu</th><th>Participants</th><th>Statut</th><th>Entreprise</th></tr>
              </thead>
              <tbody>
                {sessions.length === 0 && <tr><td colSpan={8} className="small-muted" style={{ textAlign: "center", padding: 24 }}>Aucune session sur cette période.</td></tr>}
                {sessions.map((s) => (
                  <tr key={s.id} className="clickable agenda-list-row" onClick={() => openEdit(s)}>
                    <td className="strong mono">{new Date(`${s.date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "short" })}</td>
                    <td className="mono">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</td>
                    <td className="strong">{s.title}</td>
                    <td>{s.trainerName ?? <span className="small-muted">Non affecté</span>}</td>
                    <td>{s.location ?? "—"}</td>
                    <td>{s.participantsCount}</td>
                    <td><span className={`badge badge-${TRAINING_STATUS_META[s.status]?.tone ?? "neutral"}`}>{TRAINING_STATUS_META[s.status]?.label ?? s.status}</span></td>
                    <td>{s.companyName ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="small-muted" style={{ margin: 0 }}>
        Astuce : cliquez sur un jour pour planifier une session, sur une session pour la modifier, ou glissez-la vers un autre jour pour la déplacer.
      </p>

      <SessionModal
        open={modal.open}
        initial={modal.draft}
        onClose={() => setModal({ open: false, draft: null })}
        onSaved={reload}
      />

      <ConfirmModal
        open={!!pendingMove}
        danger
        loading={moving}
        title="Déplacer malgré les conflits ?"
        confirmLabel="Déplacer quand même"
        message={
          pendingMove ? (
            <>
              Le déplacement de « {pendingMove.session.title} » au {new Date(`${pendingMove.date}T12:00:00`).toLocaleDateString("fr-FR")} crée {pendingMove.conflicts.length} conflit(s) :
              <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                {pendingMove.conflicts.map((c, i) => <li key={i}>{c.message}</li>)}
              </ul>
            </>
          ) : null
        }
        onConfirm={() => pendingMove && doMove(pendingMove.session, pendingMove.date, true)}
        onCancel={() => setPendingMove(null)}
      />
      {router && null}
    </div>
  );
}
