"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Archive, BadgeCheck, CheckCheck, Copy, Download, Eye, FileText, History, Library, Mail, Pencil, RotateCcw, Save, Send, Trash2, X } from "lucide-react";
import { api, ApiError, programExportUrl, fileUrl } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { EMAIL_STATUS_META, PROGRAM_STATUS_META, TRAINING_STATUS_META, fmtDate, fmtDateTime, fmtDuration, DOMAINS } from "@/shared/format";
import { Badge, Btn, Card, CardHead, ConfirmModal, Empty, Field, fileKind, Loading, Notice, PageHeader, StatusBadge, Tabs, useToast } from "@/components/ui";
import { RichEditor } from "@/components/rich-editor";
import { DocumentPicker, type PickedDoc } from "@/components/document-picker";
import { DocumentPreview } from "@/components/document-preview";

type Detail = {
  program: {
    id: string;
    title: string;
    domain: string | null;
    durationHours: number | null;
    status: string;
    objectives: string | null;
    targetAudience: string | null;
    prerequisites: string | null;
    content: string;
    generationMode: string;
    generationNotes: string | null;
    author: string | null;
    currentVersion: number;
    validatedAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  sources: PickedDoc[];
  versions: { id: string; version: number; title: string; content: string; status: string; author: string | null; note: string | null; createdAt: string }[];
  trainings: { id: string; title: string; status: string }[];
  emails: { id: string; subject: string; status: string; sentAt: string | null; createdAt: string }[];
  locked: boolean;
};

type Tab = "contenu" | "sources" | "versions" | "liens";

const NEXT_STATUS: Record<string, { to: string; label: string; icon: typeof Send; variant: "primary" | "navy" | "secondary" }[]> = {
  brouillon: [{ to: "a_valider", label: "Soumettre à validation", icon: Send, variant: "secondary" }],
  en_cours: [{ to: "a_valider", label: "Soumettre à validation", icon: Send, variant: "secondary" }],
  a_valider: [{ to: "valide", label: "Valider le programme", icon: BadgeCheck, variant: "primary" }],
  valide: [{ to: "archive", label: "Archiver", icon: Archive, variant: "secondary" }],
  envoye: [{ to: "archive", label: "Archiver", icon: Archive, variant: "secondary" }],
  archive: [{ to: "brouillon", label: "Remettre en brouillon", icon: RotateCcw, variant: "secondary" }],
};

export default function ProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<Detail>(`/programs/${id}`);
  const trainingOptions = useApi<{ trainings: { id: string; title: string }[] }>("/trainings");
  const [tab, setTab] = useState<Tab>("contenu");
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftHtml, setDraftHtml] = useState("");
  const [busy, setBusy] = useState(false);
  const [lockedAction, setLockedAction] = useState<null | { kind: "save" } | { kind: "restore"; versionId: string; label: string }>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [linkTraining, setLinkTraining] = useState("");
  const [openVersion, setOpenVersion] = useState<string | null>(null);

  const p = data?.program;

  useEffect(() => {
    if (p && !editing) {
      setDraftTitle(p.title);
      setDraftHtml(p.content);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id, p?.content, p?.title, editing]);

  const isLockedError = (e: unknown) => e instanceof ApiError && e.status === 409 && (e.details as { requiresConfirmation?: boolean } | undefined)?.requiresConfirmation;

  const save = async (confirm = false) => {
    if (!p) return;
    setBusy(true);
    try {
      await api.patch(`/programs/${p.id}`, { title: draftTitle, content: draftHtml, confirmValidatedUpdate: confirm });
      toast.success(`Programme enregistré (version ${p.currentVersion + 1}).`);
      setEditing(false);
      setLockedAction(null);
      reload();
    } catch (e) {
      if (isLockedError(e) && !confirm) setLockedAction({ kind: "save" });
      else toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (to: string) => {
    if (!p) return;
    setBusy(true);
    try {
      await api.patch(`/programs/${p.id}`, { status: to });
      toast.success(`Statut : ${PROGRAM_STATUS_META[to]?.label ?? to}.`);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const restore = async (confirm = false) => {
    if (!p || lockedAction?.kind !== "restore") return;
    setBusy(true);
    try {
      await api.post(`/programs/${p.id}/versions/${lockedAction.versionId}/restore`, { confirmValidatedUpdate: confirm });
      toast.success("Version restaurée. La version précédente reste dans l'historique.");
      setLockedAction(null);
      reload();
    } catch (e) {
      if (isLockedError(e) && !confirm) setLockedAction({ ...lockedAction });
      else toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const requestRestore = async (versionId: string, label: string) => {
    if (!p) return;
    if (data?.locked) {
      setLockedAction({ kind: "restore", versionId, label });
      return;
    }
    setBusy(true);
    try {
      await api.post(`/programs/${p.id}/versions/${versionId}/restore`, {});
      toast.success("Version restaurée.");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const duplicate = async () => {
    if (!p) return;
    try {
      const res = await api.post<{ program: { id: string } }>(`/programs/${p.id}/duplicate`);
      toast.success("Programme dupliqué.");
      router.push(`/programs/${res.program.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const remove = async () => {
    if (!p) return;
    setBusy(true);
    try {
      await api.del(`/programs/${p.id}${p.status === "valide" || p.status === "envoye" ? "?confirm=1" : ""}`);
      toast.success("Programme supprimé.");
      router.push("/programs");
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  };

  const updateSources = async (docs: PickedDoc[]) => {
    if (!p) return;
    try {
      await api.patch(`/programs/${p.id}`, { documentIds: docs.map((d) => d.id) });
      toast.success("Documents sources mis à jour.");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const associateTraining = async () => {
    if (!p || !linkTraining) return;
    try {
      await api.patch(`/trainings/${linkTraining}`, { programId: p.id });
      toast.success("Formation associée au programme.");
      setLinkTraining("");
      reload();
      trainingOptions.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (loading && !data) return <Loading label="Ouverture du programme…" />;
  if (error || !p || !data) {
    return (
      <div className="stack">
        <Notice tone="danger">{error ?? "Programme introuvable."}</Notice>
        <Link href="/programs" className="btn btn-secondary" style={{ width: "fit-content" }}><ArrowLeft size={16} /> Retour aux programmes</Link>
      </div>
    );
  }

  const next = NEXT_STATUS[p.status] ?? [];
  const meta = `${p.domain ?? "Domaine non renseigné"} · ${fmtDuration(p.durationHours)}`;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`
        .prog-layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 18px; align-items: start; }
        .prog-side .card { margin-bottom: 16px; }
        @media (max-width: 1100px) { .prog-layout { grid-template-columns: 1fr; } }
      `}</style>

      <div className="row" style={{ gap: 8 }}>
        <Link href="/programs" className="small-muted" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <ArrowLeft size={14} /> Mes programmes
        </Link>
      </div>

      <PageHeader
        eyebrow={`Programme · version ${p.currentVersion}`}
        title={p.title}
        subtitle={`${meta} · Auteur : ${p.author ?? "—"} · Mis à jour le ${fmtDateTime(p.updatedAt)}`}
        actions={
          <>
            <StatusBadge map={PROGRAM_STATUS_META} value={p.status} />
            {!editing ? (
              <Btn variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Modifier</Btn>
            ) : (
              <>
                <Btn variant="ghost" icon={X} onClick={() => { setEditing(false); setDraftHtml(p.content); setDraftTitle(p.title); }} disabled={busy}>Annuler</Btn>
                <Btn variant="primary" icon={Save} loading={busy} onClick={() => save(false)}>Enregistrer</Btn>
              </>
            )}
          </>
        }
      />

      <div className="card card-pad row-between" style={{ gap: 12 }}>
        <div className="row" style={{ gap: 10 }}>
          {next.map((n) => {
            const Icon = n.icon;
            return (
              <Btn key={n.to} variant={n.variant} icon={Icon} loading={busy} onClick={() => changeStatus(n.to)}>
                {n.label}
              </Btn>
            );
          })}
          <Btn variant="navy" icon={Mail} onClick={() => router.push(`/emails/new?programId=${p.id}`)}>Préparer un email</Btn>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <a className="btn btn-secondary" href={programExportUrl(p.id, "pdf")}><Download size={15} /> PDF</a>
          <a className="btn btn-secondary" href={programExportUrl(p.id, "docx")}><Download size={15} /> Word</a>
          <button className="btn btn-secondary btn-icon" title="Dupliquer" aria-label="Dupliquer" onClick={duplicate}><Copy size={15} /></button>
          <button className="btn btn-danger btn-icon" title="Supprimer" aria-label="Supprimer" onClick={() => setDeleteOpen(true)}><Trash2 size={15} /></button>
        </div>
      </div>

      {data.locked && (
        <Notice tone="warning" icon={BadgeCheck}>
          Ce programme est <strong>{PROGRAM_STATUS_META[p.status]?.label.toLowerCase()}</strong>. Toute modification de son contenu exige une confirmation et conserve la version précédente dans l'historique.
        </Notice>
      )}
      {p.generationNotes && (
        <Notice tone="neutral" icon={FileText}>
          <strong>Mode : {p.generationMode === "ia" ? "moteur IA" : p.generationMode === "assemblage" ? "assemblage à partir des sources" : "rédaction manuelle"}.</strong>
          <div style={{ marginTop: 4, whiteSpace: "pre-line" }}>{p.generationNotes}</div>
        </Notice>
      )}

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { value: "contenu", label: "Contenu", icon: FileText },
          { value: "sources", label: "Documents sources", icon: Library, count: data.sources.length },
          { value: "versions", label: "Versions", icon: History, count: data.versions.length },
          { value: "liens", label: "Formations & emails", icon: Mail, count: data.emails.length + data.trainings.length },
        ]}
      />

      {tab === "contenu" && (
        <div className="prog-layout">
          <Card pad={false}>
            <div style={{ padding: "18px 20px 0" }}>
              {editing ? (
                <Field label="Titre du programme" required>
                  <input className="input" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} />
                </Field>
              ) : null}
            </div>
            <div style={{ padding: 20 }}>
              {editing ? (
                <RichEditor value={draftHtml} onChange={setDraftHtml} minHeight={460} placeholder="Contenu du programme…" />
              ) : (
                <div className="program-view doc-prose" dangerouslySetInnerHTML={{ __html: p.content || "<p><em>Contenu vide. Modifiez le programme pour le rédiger.</em></p>" }} />
              )}
            </div>
          </Card>

          <div className="prog-side">
            <Card>
              <div className="section-title" style={{ marginBottom: 12 }}>Informations</div>
              <dl className="kv" style={{ gridTemplateColumns: "110px 1fr" }}>
                <dt>Domaine</dt>
                <dd>{p.domain ?? "—"}</dd>
                <dt>Durée</dt>
                <dd>{fmtDuration(p.durationHours)}</dd>
                <dt>Public</dt>
                <dd>{p.targetAudience ?? "—"}</dd>
                <dt>Prérequis</dt>
                <dd>{p.prerequisites ?? "—"}</dd>
                <dt>Validé le</dt>
                <dd>{p.validatedAt ? fmtDate(p.validatedAt) : "—"}</dd>
                <dt>Créé le</dt>
                <dd>{fmtDate(p.createdAt)}</dd>
              </dl>
              {p.objectives && (
                <>
                  <div className="divider" />
                  <div className="section-title" style={{ fontSize: 13.5, marginBottom: 8 }}>Objectifs</div>
                  <ul style={{ margin: 0, paddingLeft: 18, color: "var(--ink-2)", fontSize: 13.5, lineHeight: 1.6 }}>
                    {p.objectives.split("\n").filter(Boolean).map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                </>
              )}
            </Card>
            <Card>
              <div className="section-title" style={{ marginBottom: 10 }}>Parcours de validation</div>
              <div className="timeline">
                {["brouillon", "a_valider", "valide", "envoye"].map((s) => {
                  const order = ["brouillon", "en_cours", "a_valider", "valide", "envoye", "archive"];
                  const reached = order.indexOf(p.status) >= order.indexOf(s) && p.status !== "archive";
                  return (
                    <div key={s} className={`timeline-item ${reached ? "orange" : ""}`}>
                      <div className="tl-text" style={{ fontWeight: reached ? 650 : 500, color: reached ? "var(--navy)" : "var(--muted)" }}>
                        {PROGRAM_STATUS_META[s].label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === "sources" && (
        <Card pad={false}>
          <CardHead
            title="Documents sources"
            subtitle="Documents de la bibliothèque utilisés pour la génération. Ajoutez-en ou retirez-en à tout moment."
            icon={Library}
            actions={<Btn variant="primary" small icon={Library} onClick={() => setPickerOpen(true)}>Gérer les sources</Btn>}
          />
          <div className="card-body">
            {data.sources.length === 0 ? (
              <Empty icon={Library} title="Aucun document source" text="Ce programme a été rédigé sans documents sources. Vous pouvez en associer depuis la bibliothèque." />
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                {data.sources.map((s) => {
                  const k = fileKind(s.extension);
                  return (
                    <div key={s.id} className="file-row">
                      <div className={`file-ico ${k.cls}`}>{k.label}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="strong">{s.name}</div>
                        <div className="small-muted">{s.originalName}</div>
                      </div>
                      {s.extractionStatus === "extrait" ? <Badge tone="success">Lisible</Badge> : <Badge tone="warning">Non lisible</Badge>}
                      <button className="btn btn-secondary btn-sm btn-icon" aria-label="Aperçu" onClick={() => setPreviewId(s.id)}><Eye size={14} /></button>
                      <a className="btn btn-secondary btn-sm btn-icon" aria-label="Télécharger" href={fileUrl(s.id, true)}><Download size={14} /></a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      )}

      {tab === "versions" && (
        <Card pad={false}>
          <CardHead title="Historique des versions" subtitle="Chaque modification conserve la version précédente." icon={History} />
          {data.versions.length === 0 ? (
            <div className="card-body">
              <Empty icon={History} title="Aucune version antérieure" text="L'historique se remplit automatiquement lors de la prochaine modification du programme." />
            </div>
          ) : (
            <div className="stack" style={{ padding: 16, gap: 10 }}>
              {data.versions.map((v) => (
                <div key={v.id} className="card" style={{ padding: 16, boxShadow: "none" }}>
                  <div className="row-between">
                    <div>
                      <div className="strong">Version {v.version}</div>
                      <div className="small-muted">
                        {fmtDateTime(v.createdAt)} · {v.author ?? "—"} · {v.note ?? "Modification"}
                      </div>
                    </div>
                    <div className="row">
                      <StatusBadge map={PROGRAM_STATUS_META} value={v.status} />
                      <button className="btn btn-secondary btn-sm" onClick={() => setOpenVersion(openVersion === v.id ? null : v.id)}>
                        {openVersion === v.id ? "Masquer" : "Consulter"}
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => requestRestore(v.id, `Version ${v.version}`)}>
                        <RotateCcw size={13} /> Restaurer
                      </button>
                    </div>
                  </div>
                  {openVersion === v.id && (
                    <div className="program-view doc-prose mt-4" style={{ marginTop: 14 }} dangerouslySetInnerHTML={{ __html: v.content }} />
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "liens" && (
        <div className="grid grid-eq">
          <Card pad={false}>
            <CardHead title="Formations associées" icon={BadgeCheck} />
            <div className="card-body">
              {data.trainings.length === 0 && <p className="small-muted" style={{ marginTop: 0 }}>Aucune formation n'utilise ce programme.</p>}
              {data.trainings.map((t) => (
                <Link key={t.id} href={`/trainings/${t.id}`} className="list-item">
                  <div className="li-main">
                    <div className="li-title">{t.title}</div>
                  </div>
                  <StatusBadge map={TRAINING_STATUS_META} value={t.status} />
                </Link>
              ))}
              <div className="divider" />
              <div className="row">
                <select className="select" style={{ flex: 1 }} value={linkTraining} onChange={(e) => setLinkTraining(e.target.value)}>
                  <option value="">Associer une formation…</option>
                  {(trainingOptions.data?.trainings ?? []).map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
                <Btn variant="secondary" small onClick={associateTraining} disabled={!linkTraining}>Associer</Btn>
              </div>
            </div>
          </Card>
          <Card pad={false}>
            <CardHead title="Emails liés à ce programme" icon={Mail} />
            <div className="card-body">
              {data.emails.length === 0 && <p className="small-muted" style={{ marginTop: 0 }}>Aucun email envoyé pour ce programme.</p>}
              {data.emails.map((e) => (
                <Link key={e.id} href={`/emails/${e.id}`} className="list-item">
                  <div className="li-main">
                    <div className="li-title">{e.subject}</div>
                    <div className="li-sub">{e.sentAt ? `Envoyé le ${fmtDateTime(e.sentAt)}` : `Créé le ${fmtDate(e.createdAt)}`}</div>
                  </div>
                  <StatusBadge map={EMAIL_STATUS_META} value={e.status} />
                </Link>
              ))}
            </div>
          </Card>
        </div>
      )}

      {editing && (
        <Notice tone="info" icon={Pencil}>
          Mode édition : enregistrez pour créer une nouvelle version. Les mises en forme (gras, listes, liens, titres) sont conservées.
        </Notice>
      )}

      <DocumentPicker open={pickerOpen} onClose={() => setPickerOpen(false)} initial={data.sources} onConfirm={updateSources} title="Documents sources du programme" />
      <DocumentPreview id={previewId} onClose={() => setPreviewId(null)} />

      <ConfirmModal
        open={lockedAction?.kind === "save"}
        title="Modifier un programme validé ?"
        confirmLabel="Oui, enregistrer la modification"
        danger
        loading={busy}
        message="Ce programme est validé ou envoyé. Enregistrer remplacera son contenu actuel ; la version validée est conservée dans l'historique."
        onConfirm={() => save(true)}
        onCancel={() => setLockedAction(null)}
      />
      <ConfirmModal
        open={lockedAction?.kind === "restore"}
        title="Restaurer une version sur un programme validé ?"
        confirmLabel="Oui, restaurer"
        danger
        loading={busy}
        message={`Le contenu sera remplacé par « ${lockedAction?.kind === "restore" ? lockedAction.label : ""} ». La version actuelle reste dans l'historique.`}
        onConfirm={() => restore(true)}
        onCancel={() => setLockedAction(null)}
      />
      <ConfirmModal
        open={deleteOpen}
        title="Supprimer ce programme ?"
        confirmLabel="Supprimer"
        danger
        loading={busy}
        message="Le programme et son historique de versions seront supprimés. Les documents de la bibliothèque sont conservés."
        onConfirm={remove}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}

