"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Ban, BookOpen, Copy, Download, FileSignature, History, Library, Mail, Pencil, Plus, Trash2, UserMinus, UserPlus, Users, CalendarDays, Eye } from "lucide-react";
import { api, ApiError, fileUrl, programExportUrl, trainingPdfUrl } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { EMAIL_STATUS_META, EXTRACTION_META, TRAINING_STATUS_META, fmtDate, fmtDateTime, fmtTime, fmtBytes, formatDateFr } from "@/shared/format";
import { Badge, Btn, Card, CardHead, ConfirmModal, Empty, Loading, Notice, PageHeader, StatusBadge, Tabs, useToast, fileKind } from "@/components/ui";
import { SessionModal, type SessionDraft } from "@/components/session-modal";
import { ParticipantPicker, type PickedParticipant } from "@/components/participant-picker";
import { DocumentPicker, type PickedDoc } from "@/components/document-picker";
import { DocumentPreview } from "@/components/document-preview";
import { TrainingEditModal } from "@/components/training-form";
import { ConflictList, type ConflictItem } from "@/components/conflicts";

type Detail = {
  training: {
    id: string;
    title: string;
    description: string | null;
    objectives: string | null;
    domain: string | null;
    status: string;
    programId: string | null;
    programTitle: string | null;
    programStatus: string | null;
    companyName: string | null;
    trainerName: string | null;
    groupName: string | null;
    location: string | null;
    durationHours: number | null;
    expectedParticipants: number;
    trainerId: string | null;
    groupId: string | null;
    companyId: string | null;
  };
  sessions: { id: string; date: string; startTime: string; endTime: string; location: string | null; status: string; notes: string | null; trainerId: string | null; trainerName: string | null }[];
  participants: { id: string; firstName: string; lastName: string; email: string | null; phone: string | null; jobTitle: string | null; companyName: string | null; status: string }[];
  documents: { id: string; name: string; originalName: string; extension: string; category: string; sizeBytes: number; extractionStatus: string; createdAt: string }[];
  emails: { id: string; subject: string; status: string; sentAt: string | null; createdAt: string }[];
  history: { id: string; action: string; label: string; createdAt: string }[];
};

type Tab = "synthese" | "planning" | "participants" | "documents" | "admin" | "emails" | "historique";

export default function TrainingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<Detail>(`/trainings/${id}`);
  const [tab, setTab] = useState<Tab>("synthese");
  const [editOpen, setEditOpen] = useState(false);
  const [sessionModal, setSessionModal] = useState<{ open: boolean; draft: SessionDraft | null }>({ open: false, draft: null });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [docPickerOpen, setDocPickerOpen] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string[] | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pdfParticipant, setPdfParticipant] = useState("");
  const [conflictPending, setConflictPending] = useState<{ list: PickedParticipant[]; conflicts: ConflictItem[] } | null>(null);

  if (loading && !data) return <Loading label="Ouverture de la formation…" />;
  if (error || !data) {
    return (
      <div className="stack">
        <Notice tone="danger">{error ?? "Formation introuvable."}</Notice>
        <Link href="/trainings" className="btn btn-secondary" style={{ width: "fit-content" }}><ArrowLeft size={16} /> Retour</Link>
      </div>
    );
  }

  const t = data.training;
  const enrolledIds = data.participants.map((p) => p.id);

  const enroll = async (list: PickedParticipant[], force = false) => {
    setBusy(true);
    try {
      const res = await api.post<{ added: number }>(`/trainings/${t.id}/participants`, { participantIds: list.map((p) => p.id), force });
      toast.success(`${res.added} participant(s) inscrit(s).`);
      setConflictPending(null);
      reload();
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409) {
        setConflictPending({ list, conflicts: ((err.details as { conflicts?: ConflictItem[] })?.conflicts) ?? [] });
      } else {
        toast.error(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const removeParticipants = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await api.post(`/trainings/${t.id}/participants/remove`, { participantIds: removing });
      toast.success("Participant(s) retiré(s) de la formation.");
      setRemoving(null);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const linkDocuments = async (docs: PickedDoc[]) => {
    try {
      await api.post(`/trainings/${t.id}/documents`, { documentIds: docs.map((d) => d.id) });
      toast.success("Documents associés à la formation.");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const unlinkDocument = async (docId: string) => {
    try {
      await api.post(`/trainings/${t.id}/documents/remove`, { documentIds: [docId] });
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const deleteSession = async (sid: string) => {
    if (!window.confirm("Supprimer cette session ?")) return;
    try {
      await api.del(`/sessions/${sid}`);
      toast.success("Session supprimée.");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const cancelTraining = async () => {
    setBusy(true);
    try {
      await api.patch(`/trainings/${t.id}`, { status: "annulee" });
      toast.success("Formation annulée.");
      setCancelOpen(false);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const duplicate = async () => {
    try {
      const res = await api.post<{ training: { id: string } }>(`/trainings/${t.id}/duplicate`);
      toast.success("Formation dupliquée (brouillon).");
      router.push(`/trainings/${res.training.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const deleteTraining = async () => {
    setBusy(true);
    try {
      await api.del(`/trainings/${t.id}`);
      toast.success("Formation supprimée.");
      router.push("/trainings");
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  };

  const nextSession = data.sessions.find((s) => s.date >= new Date().toISOString().slice(0, 10) && s.status !== "annulee");

  return (
    <div className="stack" style={{ gap: 20 }}>
      <Link href="/trainings" className="small-muted" style={{ display: "inline-flex", alignItems: "center", gap: 6, width: "fit-content" }}>
        <ArrowLeft size={14} /> Toutes les formations
      </Link>
      <PageHeader
        eyebrow={[t.domain, t.companyName].filter(Boolean).join(" · ") || "Formation"}
        title={t.title}
        subtitle={`${data.sessions.length} session(s) · ${data.participants.length} participant(s) inscrit(s)${nextSession ? ` · Prochaine : ${fmtDate(nextSession.date)}` : ""}`}
        actions={
          <>
            <StatusBadge map={TRAINING_STATUS_META} value={t.status} />
            <Btn variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Modifier</Btn>
            <Btn variant="secondary" icon={Copy} onClick={duplicate}>Dupliquer</Btn>
            {t.status !== "annulee" && <Btn variant="secondary" icon={Ban} onClick={() => setCancelOpen(true)}>Annuler</Btn>}
            <Btn variant="danger" icon={Trash2} onClick={() => setDeleteOpen(true)} aria-label="Supprimer" />
          </>
        }
      />

      {t.status === "annulee" && <Notice tone="danger">Cette formation est annulée. Ses sessions n'apparaissent plus dans l'agenda.</Notice>}

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { value: "synthese", label: "Synthèse", icon: BookOpen },
          { value: "planning", label: "Planning", icon: CalendarDays, count: data.sessions.length },
          { value: "participants", label: "Participants", icon: Users, count: data.participants.length },
          { value: "documents", label: "Documents", icon: Library, count: data.documents.length },
          { value: "admin", label: "Documents administratifs", icon: FileSignature },
          { value: "emails", label: "Emails", icon: Mail, count: data.emails.length },
          { value: "historique", label: "Historique", icon: History },
        ]}
      />

      {tab === "synthese" && (
        <div className="grid grid-2">
          <Card pad={false}>
            <CardHead title="Détails de la formation" icon={BookOpen} />
            <div className="card-body">
              <dl className="kv">
                <dt>Domaine</dt><dd>{t.domain ?? "—"}</dd>
                <dt>Statut</dt><dd><StatusBadge map={TRAINING_STATUS_META} value={t.status} /></dd>
                <dt>Entreprise</dt><dd>{t.companyName ?? "—"}</dd>
                <dt>Formateur</dt><dd>{t.trainerName ?? "Non affecté"}</dd>
                <dt>Groupe</dt><dd>{t.groupName ?? "—"}</dd>
                <dt>Lieu</dt><dd>{t.location ?? "—"}</dd>
                <dt>Durée</dt><dd>{t.durationHours ? `${t.durationHours} h` : "—"}</dd>
                <dt>Participants</dt><dd>{data.participants.length} inscrit(s) / {t.expectedParticipants} attendu(s)</dd>
              </dl>
              {t.description && <><div className="divider" /><p className="muted-text" style={{ whiteSpace: "pre-line" }}>{t.description}</p></>}
            </div>
          </Card>
          <div className="stack" style={{ gap: 18 }}>
            <Card pad={false}>
              <CardHead title="Programme pédagogique" icon={BookOpen} />
              <div className="card-body">
                {t.programId ? (
                  <>
                    <Link href={`/programs/${t.programId}`} className="list-item" style={{ padding: "4px 0" }}>
                      <div className="li-main">
                        <div className="li-title">{t.programTitle}</div>
                        <div className="li-sub">Programme lié · statut {TRAINING_STATUS_META[t.programStatus ?? ""]?.label ?? t.programStatus}</div>
                      </div>
                      <Badge tone="info">Ouvrir</Badge>
                    </Link>
                    <div className="row" style={{ marginTop: 12 }}>
                      <a className="btn btn-secondary btn-sm" href={programExportUrl(t.programId, "pdf")}><Download size={14} /> PDF</a>
                      <a className="btn btn-secondary btn-sm" href={programExportUrl(t.programId, "docx")}><Download size={14} /> Word</a>
                    </div>
                  </>
                ) : (
                  <Notice tone="neutral">Aucun programme associé. Générez un programme depuis la gestion pédagogique.</Notice>
                )}
              </div>
            </Card>
            <Card pad={false}>
              <CardHead title="Objectifs" icon={BookOpen} />
              <div className="card-body">
                {t.objectives ? (
                  <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, color: "var(--ink-2)", fontSize: 13.5 }}>
                    {t.objectives.split("\n").filter(Boolean).map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                ) : (
                  <p className="small-muted" style={{ margin: 0 }}>Aucun objectif renseigné.</p>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === "planning" && (
        <Card pad={false}>
          <CardHead
            title="Sessions planifiées"
            subtitle="Chaque session est contrôlée (horaire, formateur, lieu, participants) avant enregistrement."
            icon={CalendarDays}
            actions={<Btn variant="primary" small icon={Plus} onClick={() => setSessionModal({ open: true, draft: null })}>Ajouter une session</Btn>}
          />
          {data.sessions.length === 0 ? (
            <div className="card-body"><Empty icon={CalendarDays} title="Aucune session" text="Planifiez les dates et horaires de cette formation." /></div>
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Date</th><th>Horaires</th><th>Lieu</th><th>Formateur</th><th>Statut</th><th /></tr></thead>
                <tbody>
                  {data.sessions.map((s) => (
                    <tr key={s.id}>
                      <td className="strong">{formatDateFr(s.date)}</td>
                      <td className="mono">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}</td>
                      <td>{s.location ?? "—"}</td>
                      <td>{s.trainerName ?? "—"}</td>
                      <td><StatusBadge map={TRAINING_STATUS_META} value={s.status} /></td>
                      <td>
                        <div className="actions">
                          <button className="btn btn-secondary btn-sm btn-icon" aria-label="Modifier ou déplacer" onClick={() => setSessionModal({ open: true, draft: { id: s.id, trainingId: t.id, date: s.date, startTime: fmtTime(s.startTime), endTime: fmtTime(s.endTime), trainerId: s.trainerId, location: s.location, status: s.status, notes: s.notes } })}><Pencil size={14} /></button>
                          <button className="btn btn-danger btn-sm btn-icon" aria-label="Supprimer la session" onClick={() => deleteSession(s.id)}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "participants" && (
        <Card pad={false}>
          <CardHead
            title="Participants inscrits"
            subtitle="Un participant peut suivre plusieurs formations. Les doubles inscriptions sont signalées."
            icon={Users}
            actions={
              <>
                {removing && removing.length > 0 && <Btn variant="danger" small icon={UserMinus} loading={busy} onClick={removeParticipants}>Retirer ({removing.length})</Btn>}
                <Btn variant="primary" small icon={UserPlus} onClick={() => setPickerOpen(true)}>Ajouter des participants</Btn>
              </>
            }
          />
          {conflictPending && (
            <div className="card-body" style={{ paddingBottom: 0 }}>
              <ConflictList conflicts={conflictPending.conflicts} title="Double inscription ou conflit de disponibilité" />
              <div className="row" style={{ marginBottom: 14 }}>
                <Btn variant="danger" small loading={busy} onClick={() => enroll(conflictPending.list, true)}>Inscrire malgré les conflits</Btn>
                <Btn variant="ghost" small onClick={() => setConflictPending(null)}>Annuler</Btn>
              </div>
            </div>
          )}
          {data.participants.length === 0 ? (
            <div className="card-body"><Empty icon={Users} title="Aucun participant inscrit" text="Ajoutez des participants, un groupe ou une liste importée." action={<Btn variant="primary" icon={UserPlus} onClick={() => setPickerOpen(true)}>Ajouter des participants</Btn>} /></div>
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="check-col"><input type="checkbox" aria-label="Tout sélectionner" checked={removing?.length === data.participants.length && data.participants.length > 0} onChange={(e) => setRemoving(e.target.checked ? data.participants.map((p) => p.id) : null)} /></th>
                    <th>Participant</th><th>Entreprise</th><th>Fonction</th><th>Email</th><th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {data.participants.map((p) => (
                    <tr key={p.id} className={removing?.includes(p.id) ? "tbl-selected" : ""}>
                      <td className="check-col">
                        <input
                          type="checkbox"
                          checked={!!removing?.includes(p.id)}
                          onChange={(e) => setRemoving((cur) => {
                            const list = new Set(cur ?? []);
                            if (e.target.checked) list.add(p.id); else list.delete(p.id);
                            return list.size ? Array.from(list) : null;
                          })}
                          aria-label={`Sélectionner ${p.lastName}`}
                        />
                      </td>
                      <td><Link href={`/participants/${p.id}`} className="strong">{p.firstName} {p.lastName}</Link></td>
                      <td>{p.companyName ?? "—"}</td>
                      <td>{p.jobTitle ?? "—"}</td>
                      <td>{p.email ?? <Badge tone="warning">Aucun email</Badge>}</td>
                      <td><Badge tone={p.status === "present" ? "success" : "neutral"}>{p.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "documents" && (
        <Card pad={false}>
          <CardHead
            title="Documents associés"
            subtitle="Documents de la bibliothèque liés à cette formation (supports, programmes, listes…)."
            icon={Library}
            actions={<Btn variant="primary" small icon={Library} onClick={() => setDocPickerOpen(true)}>Associer des documents</Btn>}
          />
          {data.documents.length === 0 ? (
            <div className="card-body"><Empty icon={Library} title="Aucun document associé" text="Associez des supports ou des programmes depuis la bibliothèque documentaire." /></div>
          ) : (
            <div className="card-body stack" style={{ gap: 8 }}>
              {data.documents.map((d) => {
                const k = fileKind(d.extension);
                return (
                  <div key={d.id} className="file-row">
                    <div className={`file-ico ${k.cls}`}>{k.label}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</div>
                      <div className="small-muted">{fmtBytes(d.sizeBytes)} · {fmtDate(d.createdAt)}</div>
                    </div>
                    <StatusBadge map={EXTRACTION_META} value={d.extractionStatus} />
                    <button className="btn btn-secondary btn-sm btn-icon" aria-label="Aperçu" onClick={() => setPreviewId(d.id)}><Eye size={14} /></button>
                    <a className="btn btn-secondary btn-sm btn-icon" aria-label="Télécharger" href={fileUrl(d.id, true)}><Download size={14} /></a>
                    <button className="btn btn-ghost btn-sm btn-icon" aria-label="Dissocier" onClick={() => unlinkDocument(d.id)}><UserMinus size={14} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {tab === "admin" && (
        <div className="grid grid-eq">
          <Card pad={false}>
            <CardHead title="Documents générés à partir des données" subtitle="Calculés à partir des informations enregistrées. Aucun document n'est signé automatiquement." icon={FileSignature} />
            <div className="card-body stack" style={{ gap: 10 }}>
              <a className="btn btn-secondary" href={trainingPdfUrl(t.id, "presence")} style={{ justifyContent: "flex-start" }}><Download size={15} /> Liste de présence (PDF)</a>
              <a className="btn btn-secondary" href={trainingPdfUrl(t.id, "rapport")} style={{ justifyContent: "flex-start" }}><Download size={15} /> Rapport de formation (PDF)</a>
              <div className="divider" />
              <label className="small-muted" style={{ fontWeight: 650 }}>Participant pour convocation ou attestation</label>
              <select className="select" value={pdfParticipant} onChange={(e) => setPdfParticipant(e.target.value)}>
                <option value="">— Choisir un participant —</option>
                {data.participants.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}
              </select>
              <div className="row">
                <a
                  className={`btn btn-secondary ${!pdfParticipant ? "disabled" : ""}`}
                  aria-disabled={!pdfParticipant}
                  style={{ pointerEvents: pdfParticipant ? "auto" : "none", opacity: pdfParticipant ? 1 : 0.5 }}
                  href={pdfParticipant ? trainingPdfUrl(t.id, "convocation", pdfParticipant) : "#"}
                >
                  <Download size={15} /> Convocation
                </a>
                <a
                  className="btn btn-secondary"
                  style={{ pointerEvents: pdfParticipant ? "auto" : "none", opacity: pdfParticipant ? 1 : 0.5 }}
                  href={pdfParticipant ? trainingPdfUrl(t.id, "attestation", pdfParticipant) : "#"}
                >
                  <Download size={15} /> Attestation de participation
                </a>
              </div>
            </div>
          </Card>
          <Card pad={false}>
            <CardHead title="Préparer la communication" icon={Mail} />
            <div className="card-body stack" style={{ gap: 10 }}>
              <p className="muted-text">Envoyez un email à tous les participants inscrits, ou à une sélection, depuis le composeur BIAT. Les adresses sont relues en base avant envoi.</p>
              <Btn variant="navy" icon={Mail} disabled={data.participants.length === 0} onClick={() => router.push(`/emails/new?trainingId=${t.id}`)}>Envoyer un email aux participants</Btn>
            </div>
          </Card>
        </div>
      )}

      {tab === "emails" && (
        <Card pad={false}>
          <CardHead title="Emails liés à cette formation" icon={Mail} />
          {data.emails.length === 0 ? (
            <div className="card-body"><Empty icon={Mail} title="Aucun email" text="Les emails envoyés à propos de cette formation apparaîtront ici." /></div>
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Objet</th><th>Statut</th><th>Date</th></tr></thead>
                <tbody>
                  {data.emails.map((e) => (
                    <tr key={e.id} className="clickable" onClick={() => router.push(`/emails/${e.id}`)}>
                      <td className="strong">{e.subject}</td>
                      <td><StatusBadge map={EMAIL_STATUS_META} value={e.status} /></td>
                      <td className="mono">{fmtDateTime(e.sentAt ?? e.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "historique" && (
        <Card pad={false}>
          <CardHead title="Historique de la formation" icon={History} />
          <div className="card-body">
            {data.history.length === 0 && <p className="small-muted" style={{ marginTop: 0 }}>Aucune activité enregistrée.</p>}
            <div className="timeline">
              {data.history.map((h) => (
                <div key={h.id} className="timeline-item">
                  <div className="tl-text">{h.label}</div>
                  <div className="tl-date">{fmtDateTime(h.createdAt)}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      <ParticipantPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={`Inscrire des participants à « ${t.title} »`}
        confirmLabel="Inscrire"
        excludeIds={enrolledIds}
        onConfirm={(list) => enroll(list, false)}
      />
      <DocumentPicker open={docPickerOpen} onClose={() => setDocPickerOpen(false)} initial={[]} onConfirm={linkDocuments} title="Associer des documents à la formation" />
      <DocumentPreview id={previewId} onClose={() => setPreviewId(null)} />
      <SessionModal
        open={sessionModal.open}
        initial={sessionModal.draft}
        lockTraining={{ id: t.id, title: t.title }}
        onClose={() => setSessionModal({ open: false, draft: null })}
        onSaved={reload}
      />
      <TrainingEditModal open={editOpen} onClose={() => setEditOpen(false)} onSaved={reload} training={{ ...t, companyName: t.companyName }} />

      <ConfirmModal
        open={cancelOpen}
        danger
        loading={busy}
        title="Annuler la formation ?"
        confirmLabel="Annuler la formation"
        message="Le statut passera à « Annulée ». Les sessions sont conservées pour l'historique mais ne sont plus comptées comme actives."
        onConfirm={cancelTraining}
        onCancel={() => setCancelOpen(false)}
      />
      <ConfirmModal
        open={deleteOpen}
        danger
        loading={busy}
        title="Supprimer cette formation ?"
        confirmLabel="Supprimer définitivement"
        message="La formation, ses sessions et ses inscriptions seront supprimés. Préférez l'annulation pour conserver l'historique."
        onConfirm={deleteTraining}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
