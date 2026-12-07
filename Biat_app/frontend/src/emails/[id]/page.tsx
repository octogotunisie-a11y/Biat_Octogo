"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CircleCheck, Download, Paperclip, Pencil, Send, Trash2, TriangleAlert } from "lucide-react";
import { api, ApiError, fileUrl } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { EMAIL_STATUS_META, RECIPIENT_STATUS_META, fmtBytes, fmtDateTime } from "@/shared/format";
import { sanitizeHtml } from "@/shared/html";
import { Badge, Btn, Card, CardHead, ConfirmModal, Loading, Notice, PageHeader, StatusBadge, useToast } from "@/components/ui";

type Detail = {
  email: { id: string; subject: string; bodyHtml: string; status: string; errorMessage: string | null; sentAt: string | null; createdAt: string; updatedAt: string };
  recipients: { id: string; kind: "to" | "cc" | "bcc"; email: string; name: string | null; status: string; errorMessage: string | null; sentAt: string | null }[];
  attachments: { id: string; documentId: string | null; fileName: string; sizeBytes: number; documentAvailable: boolean }[];
  logs: { id: string; event: string; level: string; message: string; createdAt: string }[];
  program: { id: string; title: string } | null;
  training: { id: string; title: string } | null;
  editable: boolean;
};

export default function EmailDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<Detail>(`/emails/${id}`);
  const [sending, setSending] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <Loading label="Ouverture de l'email…" />;
  if (error || !data) {
    return (
      <div className="stack">
        <Notice tone="danger">{error ?? "Email introuvable."}</Notice>
        <Link href="/emails" className="btn btn-secondary" style={{ width: "fit-content" }}><ArrowLeft size={16} /> Retour</Link>
      </div>
    );
  }

  const e = data.email;
  const sentOk = e.status === "envoye" || e.status === "partiellement_envoye";

  const send = async () => {
    setConfirmSend(false);
    setSending(true);
    try {
      const res = await api.post<{ status: string; accepted: number; total: number }>(`/emails/${e.id}/send`);
      toast.success(`Accepté par le serveur SMTP : ${res.accepted}/${res.total} destinataire(s).`);
      reload();
    } catch (err) {
      toast.error((err as ApiError).message);
      reload();
    } finally {
      setSending(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/emails/${e.id}`);
      toast.success("Brouillon supprimé.");
      router.push("/emails?view=drafts");
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`.em-layout { display: grid; grid-template-columns: minmax(0,1fr) 340px; gap: 18px; align-items: start; } @media (max-width: 1100px) { .em-layout { grid-template-columns: 1fr; } }`}</style>
      <Link href="/emails" className="small-muted" style={{ display: "inline-flex", alignItems: "center", gap: 6, width: "fit-content" }}>
        <ArrowLeft size={14} /> Emails
      </Link>
      <PageHeader
        eyebrow={e.sentAt ? `Envoyé le ${fmtDateTime(e.sentAt)}` : `Créé le ${fmtDateTime(e.createdAt)}`}
        title={e.subject}
        actions={
          <>
            <StatusBadge map={EMAIL_STATUS_META} value={e.status} />
            {data.editable && (
              <Btn variant="secondary" icon={Pencil} onClick={() => router.push(`/emails/new?emailId=${e.id}`)}>Modifier</Btn>
            )}
            {data.editable && (
              <Btn variant="primary" icon={Send} loading={sending} onClick={() => setConfirmSend(true)}>
                {e.status === "echec" ? "Renvoyer" : "Envoyer"}
              </Btn>
            )}
            {e.status === "brouillon" && <Btn variant="danger" icon={Trash2} onClick={() => setConfirmDelete(true)} aria-label="Supprimer" />}
          </>
        }
      />

      {e.status === "echec" && e.errorMessage && (
        <Notice tone="danger" icon={TriangleAlert}>
          <strong>Échec d'envoi.</strong> {e.errorMessage}
        </Notice>
      )}
      {sentOk && (
        <Notice tone={e.status === "envoye" ? "success" : "warning"} icon={CircleCheck}>
          {e.status === "envoye" ? "Tous les destinataires ont été acceptés par le serveur SMTP." : e.errorMessage ?? "Envoi partiel."}{" "}
          <span className="small-muted">L'acceptation par le serveur ne garantit pas la livraison finale dans la boîte du destinataire.</span>
        </Notice>
      )}

      <div className="em-layout">
        <div className="stack" style={{ gap: 18, minWidth: 0 }}>
          <Card pad={false}>
            <CardHead title="Message" />
            <div className="card-body">
              <div className="mail-body" style={{ border: "1px solid var(--line-2)", borderRadius: 14, padding: 22 }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(e.bodyHtml) }} />
            </div>
          </Card>

          <Card pad={false}>
            <CardHead title={`Destinataires (${data.recipients.length})`} subtitle="Statut par adresse, tel que renvoyé par le serveur SMTP." />
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Type</th><th>Nom</th><th>Adresse</th><th>Statut</th></tr></thead>
                <tbody>
                  {data.recipients.map((r) => (
                    <tr key={r.id}>
                      <td><Badge tone={r.kind === "to" ? "primary" : "neutral"}>{r.kind === "to" ? "À" : r.kind === "cc" ? "Cc" : "Cci"}</Badge></td>
                      <td>{r.name ?? "—"}</td>
                      <td className="mono">{r.email}</td>
                      <td>
                        <StatusBadge map={RECIPIENT_STATUS_META} value={r.status} />
                        {r.errorMessage && <div className="cell-sub" style={{ color: "var(--danger)" }}>{r.errorMessage}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="stack" style={{ gap: 18 }}>
          <Card>
            <div className="section-title" style={{ marginBottom: 10 }}>Informations</div>
            <dl className="kv" style={{ gridTemplateColumns: "110px 1fr" }}>
              <dt>Statut</dt><dd><StatusBadge map={EMAIL_STATUS_META} value={e.status} /></dd>
              <dt>Envoyé le</dt><dd>{e.sentAt ? fmtDateTime(e.sentAt) : "—"}</dd>
              <dt>Programme</dt><dd>{data.program ? <Link href={`/programs/${data.program.id}`} style={{ color: "var(--navy-2)", fontWeight: 600 }}>{data.program.title}</Link> : "—"}</dd>
              <dt>Formation</dt><dd>{data.training ? <Link href={`/trainings/${data.training.id}`} style={{ color: "var(--navy-2)", fontWeight: 600 }}>{data.training.title}</Link> : "—"}</dd>
            </dl>
          </Card>
          <Card>
            <div className="section-title" style={{ marginBottom: 10 }}><Paperclip size={15} /> Pièces jointes</div>
            {data.attachments.length === 0 && <p className="small-muted" style={{ margin: 0 }}>Aucune pièce jointe.</p>}
            <div className="stack" style={{ gap: 8 }}>
              {data.attachments.map((a) => (
                <div key={a.id} className="file-row" style={{ padding: "10px 12px" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.fileName}</div>
                    <div className="small-muted">{fmtBytes(a.sizeBytes)}</div>
                  </div>
                  {a.documentAvailable && a.documentId ? (
                    <a className="btn btn-secondary btn-sm btn-icon" href={fileUrl(a.documentId, true)} aria-label="Télécharger"><Download size={14} /></a>
                  ) : (
                    <Badge tone="warning">Indisponible</Badge>
                  )}
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <div className="section-title" style={{ marginBottom: 10 }}>Journal d'envoi</div>
            <div className="timeline">
              {data.logs.length === 0 && <p className="small-muted" style={{ margin: 0 }}>Aucun événement.</p>}
              {data.logs.map((l) => (
                <div key={l.id} className="timeline-item" style={{ borderColor: l.level === "error" ? "var(--danger)" : undefined }}>
                  <div className="tl-text" style={{ color: l.level === "error" ? "var(--danger)" : undefined }}>{l.message}</div>
                  <div className="tl-date">{fmtDateTime(l.createdAt)}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmModal
        open={confirmSend}
        loading={sending}
        title={e.status === "echec" ? "Renvoyer cet email ?" : "Envoyer cet email ?"}
        confirmLabel="Envoyer"
        message={`« ${e.subject} » sera transmis à ${data.recipients.filter((r) => r.kind === "to").length} destinataire(s) principal(aux). Vérifiez les adresses avant de confirmer.`}
        onConfirm={send}
        onCancel={() => setConfirmSend(false)}
      />
      <ConfirmModal
        open={confirmDelete}
        danger
        loading={busy}
        title="Supprimer ce brouillon ?"
        confirmLabel="Supprimer"
        message="Le brouillon et ses destinataires seront supprimés."
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
