"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Library, Mail, Paperclip, Plus, Save, Send, Users, X, AlertTriangle } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { fmtBytes } from "@/shared/format";
import { sanitizeHtml } from "@/shared/html";
import { Badge, Btn, Card, CardHead, ConfirmModal, Field, fileKind, Loading, Modal, Notice, PageHeader, useToast } from "@/components/ui";
import { RichEditor } from "@/components/rich-editor";
import { ParticipantPicker, type PickedParticipant } from "@/components/participant-picker";
import { DocumentPicker, type PickedDoc } from "@/components/document-picker";

type Kind = "to" | "cc" | "bcc";
type Rcp = { kind: Kind; email: string; name: string | null; participantId: string | null };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const KIND_LABEL: Record<Kind, string> = { to: "À", cc: "Cc", bcc: "Cci" };

export default function ComposePage() {
  const router = useRouter();
  const toast = useToast();
  const [emailId, setEmailId] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [recipients, setRecipients] = useState<Rcp[]>([]);
  const [attachments, setAttachments] = useState<PickedDoc[]>([]);
  const [programId, setProgramId] = useState<string | null>(null);
  const [trainingId, setTrainingId] = useState<string | null>(null);
  const [freeInput, setFreeInput] = useState<Record<Kind, string>>({ to: "", cc: "", bcc: "" });
  const [pickerKind, setPickerKind] = useState<Kind | null>(null);
  const [docOpen, setDocOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadingInit, setLoadingInit] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lockedReason, setLockedReason] = useState<string | null>(null);
  const settings = useApi<{ settings: { signatureHtml: string; organizationName: string }; smtp: { configured: boolean; host: string | null; from: string | null } }>("/settings");

  // Initialisation selon les paramètres : brouillon existant, programme, formation, participants.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const run = async () => {
      try {
        const existing = params.get("emailId");
        const prog = params.get("programId");
        const training = params.get("trainingId");
        const pids = params.get("participantIds");

        if (existing) {
          const res = await api.get<{
            email: { id: string; subject: string; bodyHtml: string; status: string; programId: string | null; trainingId: string | null };
            recipients: { kind: Kind; email: string; name: string | null; participantId: string | null }[];
            attachments: { documentId: string | null; fileName: string; sizeBytes: number; documentAvailable: boolean }[];
            editable: boolean;
          }>(`/emails/${existing}`);
          if (!res.editable) {
            setLockedReason("Cet email a déjà été envoyé et ne peut plus être modifié.");
          }
          setEmailId(res.email.id);
          setSubject(res.email.subject);
          setBody(res.email.bodyHtml);
          setProgramId(res.email.programId);
          setTrainingId(res.email.trainingId);
          setRecipients(res.recipients.map((r) => ({ kind: r.kind, email: r.email, name: r.name, participantId: r.participantId })));
          setAttachments(
            res.attachments
              .filter((a) => a.documentId && a.documentAvailable)
              .map((a) => ({ id: a.documentId as string, name: a.fileName, originalName: a.fileName, extension: a.fileName.split(".").pop() ?? "", category: "", extractionStatus: "extrait", extractionError: null, sizeBytes: a.sizeBytes, createdAt: "" })),
          );
          setLoadingInit(false);
          return;
        }

        let initialBody = "";
        const s = await api.get<{ settings: { signatureHtml: string } }>("/settings");
        initialBody = `<p>Bonjour,</p><p><br></p>${s.settings.signatureHtml}`;

        if (prog) {
          const draft = await api.post<{ subject: string; bodyHtml: string; programId: string; trainingId: string | null; document: PickedDoc; warning: string | null }>(`/programs/${prog}/email-draft`);
          setSubject(draft.subject);
          setBody(draft.bodyHtml);
          setProgramId(draft.programId);
          setTrainingId(draft.trainingId);
          setAttachments([draft.document]);
          if (draft.warning) setNotice(draft.warning);
        } else {
          setBody(initialBody);
        }

        if (training) {
          const t = await api.get<{ participants: { id: string; firstName: string; lastName: string; email: string | null }[] }>(`/trainings/${training}`);
          setTrainingId(training);
          const withMail = t.participants.filter((p) => p.email);
          setRecipients((list) => mergeRecipients(list, withMail.map((p) => ({ kind: "to", email: p.email as string, name: `${p.firstName} ${p.lastName}`, participantId: p.id }))));
          if (withMail.length < t.participants.length) setNotice(`${t.participants.length - withMail.length} participant(s) sans adresse email ont été ignorés.`);
        }

        if (pids) {
          const ids = pids.split(",").filter(Boolean);
          const all = await api.get<{ participants: { id: string; firstName: string; lastName: string; email: string | null }[] }>("/participants");
          const chosen = all.participants.filter((p) => ids.includes(p.id));
          setRecipients((list) =>
            mergeRecipients(
              list,
              chosen.filter((p) => p.email).map((p) => ({ kind: "to", email: p.email as string, name: `${p.firstName} ${p.lastName}`, participantId: p.id })),
            ),
          );
        }
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setLoadingInit(false);
      }
    };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const counts = useMemo(() => ({
    to: recipients.filter((r) => r.kind === "to").length,
    cc: recipients.filter((r) => r.kind === "cc").length,
    bcc: recipients.filter((r) => r.kind === "bcc").length,
  }), [recipients]);
  const total = new Set(recipients.map((r) => r.email.toLowerCase())).size;

  const addFree = (kind: Kind) => {
    const raw = freeInput[kind].trim();
    if (!raw) return;
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    const invalid = parts.filter((p) => !EMAIL_RE.test(p.toLowerCase()));
    if (invalid.length) {
      setErrors((e) => ({ ...e, [kind]: `Adresse invalide : ${invalid.join(", ")}` }));
      return;
    }
    setRecipients((list) => mergeRecipients(list, parts.map((p) => ({ kind, email: p.toLowerCase(), name: null, participantId: null }))));
    setFreeInput((f) => ({ ...f, [kind]: "" }));
    setErrors((e) => ({ ...e, [kind]: "" }));
  };

  const addPicked = (kind: Kind, list: PickedParticipant[]) => {
    const withMail = list.filter((p) => p.email);
    if (withMail.length < list.length) toast.warning(`${list.length - withMail.length} participant(s) sans adresse email ignoré(s).`);
    setRecipients((cur) =>
      mergeRecipients(cur, withMail.map((p) => ({ kind, email: (p.email as string).toLowerCase(), name: `${p.firstName} ${p.lastName}`, participantId: p.id }))),
    );
  };

  const buildPayload = () => ({
    subject: subject.trim(),
    bodyHtml: body,
    recipients: recipients.map((r) => ({ kind: r.kind, email: r.email, name: r.name, participantId: r.participantId })),
    attachmentDocumentIds: attachments.map((a) => a.id),
    programId,
    trainingId,
  });

  const save = async (silent = false): Promise<string | null> => {
    setErrors({});
    setSaving(true);
    try {
      const payload = buildPayload();
      if (emailId) {
        await api.patch(`/emails/${emailId}`, payload);
        if (!silent) toast.success("Brouillon enregistré.");
        return emailId;
      }
      const res = await api.post<{ email: { id: string } }>("/emails", payload);
      setEmailId(res.email.id);
      if (!silent) toast.success("Brouillon enregistré.");
      window.history.replaceState(null, "", `/emails/new?emailId=${res.email.id}`);
      return res.email.id;
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 422) {
        setErrors({ recipients: err.message });
        toast.error(err.message);
      } else {
        toast.error(err.message);
      }
      return null;
    } finally {
      setSaving(false);
    }
  };

  const send = async () => {
    setConfirmOpen(false);
    const id = await save(true);
    if (!id) return;
    setSending(true);
    try {
      const res = await api.post<{ status: string; accepted: number; total: number }>(`/emails/${id}/send`);
      if (res.status === "envoye") toast.success(`Email accepté par le serveur SMTP pour ${res.accepted} destinataire(s).`);
      else toast.warning(`Envoi partiel : ${res.accepted}/${res.total} destinataire(s) accepté(s).`);
      router.push(`/emails/${id}`);
    } catch (e) {
      toast.error((e as Error).message);
      router.push(`/emails/${id}`);
    } finally {
      setSending(false);
    }
  };

  const requestSend = () => {
    const e: Record<string, string> = {};
    if (!subject.trim()) e.subject = "L'objet est obligatoire.";
    if (counts.to === 0) e.recipients = "Ajoutez au moins un destinataire (champ À).";
    setErrors(e);
    if (Object.keys(e).length) return;
    setConfirmOpen(true);
  };

  const smtpReady = settings.data?.smtp.configured ?? true;
  const editable = !lockedReason;

  if (loadingInit) return <Loading label="Préparation de l'email…" />;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`.compose { display: grid; grid-template-columns: minmax(0,1fr) 320px; gap: 18px; align-items: start; } @media (max-width: 1100px) { .compose { grid-template-columns: 1fr; } } .rcp-chip { display:inline-flex; align-items:center; gap:6px; padding: 3px 6px 3px 8px; border-radius: 999px; font-size: 12.5px; background:#f0f4fb; border:1px solid #dbe4f3; color: var(--navy); max-width: 100%; } .rcp-chip.cc { background:#fff8ec; border-color:#f5dfa8; } .rcp-chip.bcc { background:#f6f1ff; border-color:#e0d1fb; }`}</style>
      <PageHeader
        eyebrow="Communication"
        title={emailId ? "Modifier le brouillon" : "Nouvel email"}
        subtitle="Destinataires vérifiés, éditeur riche, pièces jointes de la bibliothèque. L'envoi est réalisé par le serveur SMTP BIAT."
        actions={<Link href="/emails" className="btn btn-secondary">Retour aux emails</Link>}
      />

      {lockedReason && <Notice tone="warning">{lockedReason}</Notice>}
      {notice && <Notice tone="info">{notice}</Notice>}
      {!smtpReady && (
        <Notice tone="warning" icon={AlertTriangle}>
          <strong>SMTP non configuré.</strong> Renseignez SMTP_HOST, SMTP_USER, SMTP_PASSWORD et SMTP_FROM dans le fichier .env. Vous pouvez rédiger et enregistrer vos brouillons ; l'envoi sera refusé tant que la configuration est incomplète.
        </Notice>
      )}

      <div className="compose">
        <div className="stack" style={{ gap: 18, minWidth: 0 }}>
          <Card pad={false}>
            <CardHead title="Destinataires" icon={Users} subtitle="Saisissez des adresses, ou ajoutez des participants, un groupe, une formation ou une liste importée." />
            <div className="card-body">
              {(["to", "cc", "bcc"] as Kind[]).map((kind) => {
                const list = recipients.filter((r) => r.kind === kind);
                return (
                  <div key={kind} style={{ marginBottom: 16 }}>
                    <div className="row-between" style={{ marginBottom: 6 }}>
                      <label style={{ fontSize: 12.5, fontWeight: 650, color: "var(--ink-2)" }}>
                        {kind === "to" ? "Destinataires (À)" : kind === "cc" ? "Copie (Cc)" : "Copie cachée (Cci)"}
                        <span className="small-muted" style={{ fontWeight: 500 }}> · {list.length}</span>
                      </label>
                      <Btn variant="ghost" small icon={Users} disabled={!editable} onClick={() => setPickerKind(kind)}>Participants…</Btn>
                    </div>
                    <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                      <input
                        className="input"
                        placeholder="nom@domaine.tn — séparez par des virgules"
                        value={freeInput[kind]}
                        disabled={!editable}
                        onChange={(e) => setFreeInput((f) => ({ ...f, [kind]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === ",") {
                            e.preventDefault();
                            addFree(kind);
                          }
                        }}
                        onBlur={() => addFree(kind)}
                      />
                      <Btn variant="secondary" small icon={Plus} disabled={!editable} onClick={() => addFree(kind)} />
                    </div>
                    {errors[kind] && <div className="err" style={{ marginTop: 4 }}>{errors[kind]}</div>}
                    {list.length > 0 && (
                      <div className="chip-list">
                        {list.map((r) => (
                          <span key={`${r.kind}-${r.email}`} className={`rcp-chip ${kind === "to" ? "" : kind}`} title={r.email}>
                            {r.name ? `${r.name} <${r.email}>` : r.email}
                            {editable && (
                              <button onClick={() => setRecipients((cur) => cur.filter((x) => !(x.email === r.email && x.kind === r.kind)))} aria-label={`Retirer ${r.email}`} style={{ border: 0, background: "transparent", cursor: "pointer", color: "inherit", display: "grid", placeItems: "center" }}>
                                <X size={12} />
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              {errors.recipients && <Notice tone="danger">{errors.recipients}</Notice>}
            </div>
          </Card>

          <Card pad={false}>
            <div className="card-body">
              <Field label="Objet" required error={errors.subject}>
                <input className="input" value={subject} disabled={!editable} onChange={(e) => setSubject(e.target.value)} placeholder="Programme de formation — Management d'équipe" />
              </Field>
              <Field label="Message">
                {editable ? (
                  <RichEditor value={body} onChange={setBody} minHeight={340} placeholder="Rédigez votre message…" />
                ) : (
                  <div className="program-view doc-prose" dangerouslySetInnerHTML={{ __html: sanitizeHtml(body) }} />
                )}
              </Field>
              <div className="small-muted">La signature de l'organisation est ajoutée automatiquement depuis les paramètres ; vous pouvez la modifier ici.</div>
            </div>
          </Card>

          <Card pad={false}>
            <CardHead
              title="Pièces jointes"
              icon={Paperclip}
              actions={<Btn variant="secondary" small icon={Library} disabled={!editable} onClick={() => setDocOpen(true)}>Joindre depuis la bibliothèque</Btn>}
            />
            <div className="card-body">
              {attachments.length === 0 ? (
                <p className="small-muted" style={{ margin: 0 }}>Aucune pièce jointe. Les documents de la bibliothèque sont joints sans réimportation.</p>
              ) : (
                <div className="stack" style={{ gap: 8 }}>
                  {attachments.map((a) => {
                    const k = fileKind(a.extension);
                    return (
                      <div key={a.id} className="file-row" style={{ padding: "10px 12px" }}>
                        <div className={`file-ico ${k.cls}`} style={{ width: 34, height: 34 }}>{k.label}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.name}</div>
                          <div className="small-muted">{a.sizeBytes ? fmtBytes(a.sizeBytes) : "Document de la bibliothèque"}</div>
                        </div>
                        {editable && (
                          <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Retirer la pièce jointe" onClick={() => setAttachments((list) => list.filter((x) => x.id !== a.id))}>
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>

          <div className="row-between" style={{ gap: 10 }}>
            <Btn variant="secondary" icon={Eye} onClick={() => setPreviewOpen(true)}>Prévisualiser</Btn>
            <div className="row">
              <Btn variant="secondary" icon={Save} loading={saving} disabled={!editable || sending} onClick={() => save(false)}>Enregistrer le brouillon</Btn>
              <Btn variant="primary" icon={Send} loading={sending} disabled={!editable || saving} onClick={requestSend}>Envoyer</Btn>
            </div>
          </div>
        </div>

        <div className="stack" style={{ gap: 18 }}>
          <Card>
            <div className="section-title" style={{ marginBottom: 12 }}>Résumé d'envoi</div>
            <dl className="kv" style={{ gridTemplateColumns: "1fr auto" }}>
              <dt>Destinataires (À)</dt><dd className="mono">{counts.to}</dd>
              <dt>En copie (Cc)</dt><dd className="mono">{counts.cc}</dd>
              <dt>En copie cachée (Cci)</dt><dd className="mono">{counts.bcc}</dd>
              <dt><strong>Adresses uniques</strong></dt><dd className="mono"><strong>{total}</strong></dd>
              <dt>Pièces jointes</dt><dd className="mono">{attachments.length}</dd>
            </dl>
            {programId && (
              <>
                <div className="divider" />
                <Badge tone="info">Programme lié · PDF joint</Badge>
              </>
            )}
            {trainingId && (
              <div style={{ marginTop: 8 }}>
                <Badge tone="primary">Formation liée</Badge>
              </div>
            )}
          </Card>
          <Card>
            <div className="section-title" style={{ marginBottom: 8 }}>Bonnes pratiques</div>
            <ul style={{ margin: 0, paddingLeft: 18, color: "var(--ink-2)", fontSize: 13, lineHeight: 1.7 }}>
              <li>Vérifiez les destinataires avant l'envoi : un email envoyé ne peut pas être rappelé.</li>
              <li>Utilisez la Cci pour les listes de participants afin de protéger leurs adresses.</li>
              <li>Les champs entre crochets doivent être remplacés par des données réelles.</li>
            </ul>
          </Card>
        </div>
      </div>

      <ParticipantPicker
        open={pickerKind !== null}
        onClose={() => setPickerKind(null)}
        title={`Ajouter des destinataires (${pickerKind ? KIND_LABEL[pickerKind] : ""})`}
        confirmLabel="Ajouter"
        onConfirm={(list) => pickerKind && addPicked(pickerKind, list)}
      />
      <DocumentPicker open={docOpen} onClose={() => setDocOpen(false)} initial={attachments} onConfirm={setAttachments} title="Pièces jointes depuis la bibliothèque" />

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Prévisualisation" subtitle="Rendu tel que reçu par le destinataire (hors styles du client de messagerie)." width={760}>
        <div className="mail-preview">
          <div className="mail-head">
            <div><b>À</b> {recipients.filter((r) => r.kind === "to").map((r) => r.email).join(", ") || "—"}</div>
            {counts.cc > 0 && <div><b>Cc</b> {recipients.filter((r) => r.kind === "cc").map((r) => r.email).join(", ")}</div>}
            <div><b>Objet</b> <strong>{subject || "(sans objet)"}</strong></div>
            {attachments.length > 0 && <div><b>Pièces</b> {attachments.map((a) => a.name).join(" · ")}</div>}
          </div>
          <div className="mail-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(body) }} />
        </div>
      </Modal>

      <ConfirmModal
        open={confirmOpen}
        loading={sending}
        title="Confirmer l'envoi ?"
        confirmLabel={`Envoyer à ${total} destinataire(s)`}
        message={
          <>
            L'email « <strong>{subject}</strong> » sera transmis au serveur SMTP pour <strong>{counts.to} destinataire(s)</strong>
            {counts.cc + counts.bcc > 0 ? `, avec ${counts.cc} en copie et ${counts.bcc} en copie cachée` : ""}.
            {attachments.length > 0 ? ` ${attachments.length} pièce(s) jointe(s).` : ""} Un envoi ne peut pas être annulé.
          </>
        }
        onConfirm={send}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

function mergeRecipients(current: Rcp[], incoming: Rcp[]): Rcp[] {
  const seen = new Set(current.map((r) => r.email.toLowerCase()));
  const next = [...current];
  for (const r of incoming) {
    const key = r.email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    next.push({ ...r, email: key });
  }
  return next;
}
