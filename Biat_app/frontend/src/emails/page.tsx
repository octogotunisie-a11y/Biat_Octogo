"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { History, Mail, PenLine, Send, Trash2, FileText } from "lucide-react";
import { api } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { EMAIL_STATUS_META, fmtDateTime } from "@/shared/format";
import { Badge, Btn, Card, ConfirmModal, Empty, Loading, Notice, PageHeader, SearchBox, Segmented, StatusBadge, useDebounced, useToast } from "@/components/ui";

type View = "drafts" | "sent" | "history";
type EmailRow = {
  id: string;
  subject: string;
  status: string;
  recipientCount: number;
  failedCount: number;
  errorMessage: string | null;
  sentAt: string | null;
  updatedAt: string;
  createdAt: string;
};
type LogRow = { id: string; event: string; level: string; message: string; createdAt: string; emailId: string; subject: string; emailStatus: string };

const EVENT_LABELS: Record<string, string> = {
  cree: "Brouillon créé",
  modifie: "Brouillon modifié",
  envoi_demarre: "Envoi lancé",
  accepte: "Accepté par le serveur SMTP",
  echec: "Échec d'envoi",
  echec_partiel: "Envoi partiel",
};

export default function EmailsPage() {
  const router = useRouter();
  const toast = useToast();
  const [view, setView] = useState<View>("drafts");
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [deleting, setDeleting] = useState<EmailRow | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    if (v === "sent" || v === "history" || v === "drafts") setView(v);
  }, []);

  const changeView = (v: View) => {
    setView(v);
    window.history.replaceState(null, "", `/emails?view=${v}`);
  };

  const listUrl = view === "history" ? `/emails?view=history` : `/emails?view=${view}${dq ? `&q=${encodeURIComponent(dq)}` : ""}`;
  const { data, error, loading, reload } = useApi<{ emails?: EmailRow[]; logs?: LogRow[] }>(listUrl);

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/emails/${deleting.id}`);
      toast.success("Brouillon supprimé.");
      setDeleting(null);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rows = data?.emails ?? [];
  const logs = (data?.logs ?? []).filter((l) => !dq || l.subject.toLowerCase().includes(dq.toLowerCase()));

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Communication"
        title="Emails"
        subtitle="Préparez, envoyez et suivez vos emails professionnels. Un email est marqué « accepté » lorsque le serveur SMTP l'a pris en charge ; la livraison finale n'est pas garantie."
        actions={<Btn variant="primary" icon={PenLine} onClick={() => router.push("/emails/new")}>Nouvel email</Btn>}
      />

      <Card pad={false}>
        <div className="toolbar" style={{ padding: 16, marginBottom: 0 }}>
          <Segmented<View>
            value={view}
            onChange={changeView}
            options={[
              { value: "drafts", label: "Brouillons" },
              { value: "sent", label: "Envoyés" },
              { value: "history", label: "Historique" },
            ]}
          />
          <div style={{ marginLeft: "auto", flex: "1 1 260px", maxWidth: 380 }}>
            <SearchBox value={q} onChange={setQ} placeholder={view === "history" ? "Filtrer par objet…" : "Rechercher par objet…"} />
          </div>
        </div>

        {loading && !data ? (
          <Loading label="Chargement des emails…" />
        ) : error ? (
          <div style={{ padding: 16 }}><Notice tone="danger">{error}</Notice></div>
        ) : view !== "history" ? (
          rows.length === 0 ? (
            <div style={{ padding: 16 }}>
              <Empty
                icon={view === "drafts" ? FileText : Send}
                title={view === "drafts" ? "Aucun brouillon" : "Aucun email envoyé"}
                text={view === "drafts" ? "Rédigez un email ou préparez-en un depuis un programme validé." : "Les emails envoyés et leur statut apparaîtront ici."}
                action={view === "drafts" ? <Btn variant="primary" icon={PenLine} onClick={() => router.push("/emails/new")}>Rédiger un email</Btn> : undefined}
              />
            </div>
          ) : (
            <div className="table-wrap" style={{ borderTop: "1px solid var(--line-2)" }}>
              <table className="tbl">
                <thead>
                  <tr><th>Objet</th><th>Statut</th><th>Destinataires</th><th>{view === "sent" ? "Envoyé le" : "Modifié le"}</th><th>Erreur</th><th style={{ textAlign: "right" }}>Actions</th></tr>
                </thead>
                <tbody>
                  {rows.map((e) => (
                    <tr key={e.id} className="clickable" onClick={() => router.push(`/emails/${e.id}`)}>
                      <td>
                        <div className="strong" style={{ maxWidth: 340, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.subject}</div>
                      </td>
                      <td><StatusBadge map={EMAIL_STATUS_META} value={e.status} /></td>
                      <td>
                        <Badge tone="neutral"><Mail size={11} /> {e.recipientCount}</Badge>
                        {e.failedCount > 0 && <Badge tone="danger">{e.failedCount} échec(s)</Badge>}
                      </td>
                      <td className="mono">{fmtDateTime(e.sentAt ?? e.updatedAt)}</td>
                      <td className="small-muted" style={{ maxWidth: 260 }}>{e.errorMessage ?? "—"}</td>
                      <td onClick={(ev) => ev.stopPropagation()}>
                        <div className="actions">
                          {view === "drafts" && (
                            <button className="btn btn-danger btn-sm btn-icon" aria-label="Supprimer le brouillon" onClick={() => setDeleting(e)}><Trash2 size={14} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : logs.length === 0 ? (
          <div style={{ padding: 16 }}>
            <Empty icon={History} title="Aucun événement" text="L'historique enregistre chaque création, modification et tentative d'envoi." />
          </div>
        ) : (
          <div className="table-wrap" style={{ borderTop: "1px solid var(--line-2)" }}>
            <table className="tbl">
              <thead><tr><th>Date</th><th>Événement</th><th>Niveau</th><th>Email</th><th>Détail</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="mono">{fmtDateTime(l.createdAt)}</td>
                    <td className="strong">{EVENT_LABELS[l.event] ?? l.event}</td>
                    <td>
                      <Badge tone={l.level === "success" ? "success" : l.level === "error" ? "danger" : "info"}>
                        {l.level === "success" ? "Succès" : l.level === "error" ? "Erreur" : "Info"}
                      </Badge>
                    </td>
                    <td><Link href={`/emails/${l.emailId}`} style={{ color: "var(--navy-2)", fontWeight: 600 }}>{l.subject}</Link></td>
                    <td className="small-muted" style={{ maxWidth: 380 }}>{l.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmModal
        open={!!deleting}
        danger
        loading={busy}
        title="Supprimer ce brouillon ?"
        confirmLabel="Supprimer"
        message={`« ${deleting?.subject ?? ""} » sera supprimé. Un email déjà envoyé ne peut pas être supprimé.`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
