"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, ListChecks, Pencil, Trash2 } from "lucide-react";
import { api, csvExportUrl } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { TRAINING_STATUS_META, TRAINING_STATUS_VALUES, fmtTime, formatDateFr } from "@/shared/format";
import { Btn, Card, ConfirmModal, Empty, Loading, Notice, PageHeader, SearchBox, StatusBadge, useDebounced, useToast } from "@/components/ui";
import { SessionModal, type SessionDraft } from "@/components/session-modal";
import type { AgendaSession } from "../agenda/page";

export default function SessionsPage() {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [status, setStatus] = useState("");
  const [trainerId, setTrainerId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [modal, setModal] = useState<{ open: boolean; draft: SessionDraft | null }>({ open: false, draft: null });
  const [deleting, setDeleting] = useState<AgendaSession | null>(null);
  const [busy, setBusy] = useState(false);

  const params = new URLSearchParams();
  if (dq) params.set("q", dq);
  if (status) params.set("status", status);
  if (trainerId) params.set("trainerId", trainerId);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const { data, error, loading, reload } = useApi<{ sessions: AgendaSession[] }>(`/sessions?${params.toString()}`);
  const trainers = useApi<{ trainers: { id: string; firstName: string; lastName: string }[] }>("/trainers");
  const sessions = data?.sessions ?? [];

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/sessions/${deleting.id}`);
      toast.success("Session supprimée.");
      setDeleting(null);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Planning"
        title="Sessions"
        subtitle="Liste de toutes les sessions planifiées, filtrables par période, statut et formateur. Export disponible pour vos plannings."
        actions={
          <>
            <Btn variant="secondary" icon={Download} onClick={() => (window.location.href = csvExportUrl("sessions"))}>Exporter CSV</Btn>
            <Btn variant="primary" icon={ListChecks} onClick={() => setModal({ open: true, draft: null })}>Planifier une session</Btn>
          </>
        }
      />

      <Card pad={false}>
        <div className="toolbar" style={{ padding: 16, marginBottom: 0 }}>
          <SearchBox value={q} onChange={setQ} placeholder="Formation ou lieu…" />
          <input type="date" className="input" style={{ width: 170 }} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Du" />
          <input type="date" className="input" style={{ width: 170 }} value={to} onChange={(e) => setTo(e.target.value)} aria-label="Au" />
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Statut">
            <option value="">Tous les statuts</option>
            {TRAINING_STATUS_VALUES.map((s) => <option key={s} value={s}>{TRAINING_STATUS_META[s].label}</option>)}
          </select>
          <select className="select" value={trainerId} onChange={(e) => setTrainerId(e.target.value)} aria-label="Formateur">
            <option value="">Tous les formateurs</option>
            {(trainers.data?.trainers ?? []).map((t) => <option key={t.id} value={t.id}>{t.firstName} {t.lastName}</option>)}
          </select>
        </div>

        {loading && !data ? (
          <Loading />
        ) : error ? (
          <div style={{ padding: 16 }}><Notice tone="danger">{error}</Notice></div>
        ) : sessions.length === 0 ? (
          <div style={{ padding: 16 }}>
            <Empty icon={ListChecks} title="Aucune session" text="Planifiez une session ou ajustez les filtres." action={<Btn variant="primary" onClick={() => setModal({ open: true, draft: null })}>Planifier une session</Btn>} />
          </div>
        ) : (
          <div className="table-wrap" style={{ marginTop: 16 }}>
            <table className="tbl">
              <thead>
                <tr><th>Date</th><th>Horaires</th><th>Formation</th><th>Formateur</th><th>Lieu</th><th>Participants</th><th>Statut</th><th style={{ textAlign: "right" }}>Actions</th></tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className="clickable" onClick={() => router.push(`/trainings/${s.trainingId}`)}>
                    <td className="strong">{formatDateFr(s.date)}</td>
                    <td className="mono">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</td>
                    <td>
                      <div className="strong" style={{ maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</div>
                      <div className="cell-sub">{s.companyName ?? "Entreprise non renseignée"}</div>
                    </td>
                    <td>{s.trainerName ?? <span className="small-muted">Non affecté</span>}</td>
                    <td>{s.location ?? "—"}</td>
                    <td>{s.participantsCount}</td>
                    <td><StatusBadge map={TRAINING_STATUS_META} value={s.status} /></td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="actions">
                        <button className="btn btn-secondary btn-sm btn-icon" aria-label="Modifier" onClick={() => setModal({ open: true, draft: { id: s.id, trainingId: s.trainingId, date: s.date, startTime: fmtTime(s.startTime), endTime: fmtTime(s.endTime), trainerId: s.trainerId, location: s.location, status: s.status, notes: s.notes } })}><Pencil size={14} /></button>
                        <button className="btn btn-danger btn-sm btn-icon" aria-label="Supprimer" onClick={() => setDeleting(s)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <SessionModal open={modal.open} initial={modal.draft} onClose={() => setModal({ open: false, draft: null })} onSaved={reload} />
      <ConfirmModal
        open={!!deleting}
        danger
        loading={busy}
        title="Supprimer cette session ?"
        confirmLabel="Supprimer"
        message={`La session « ${deleting?.title ?? ""} » du ${deleting ? formatDateFr(deleting.date) : ""} sera supprimée du planning.`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
