"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Building2, CalendarDays, GraduationCap, History, Mail, Pencil, Trash2, UsersRound } from "lucide-react";
import { api } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { EMAIL_STATUS_META, RECIPIENT_STATUS_META, TRAINING_STATUS_META, fmtDate, fmtDateTime, fmtTime } from "@/shared/format";
import { Badge, Btn, Card, CardHead, ConfirmModal, Empty, Loading, Notice, PageHeader, StatusBadge, Tabs, useToast } from "@/components/ui";
import { ParticipantFormModal } from "@/components/participant-form";

type Detail = {
  participant: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    jobTitle: string | null;
    department: string | null;
    notes: string | null;
    importBatch: string | null;
    companyName: string | null;
    createdAt: string;
  };
  groups: { id: string; name: string }[];
  trainings: { id: string; title: string; status: string; programTitle: string | null; participantStatus: string; enrolledAt: string }[];
  upcomingSessions: { title: string; date: string; startTime: string; endTime: string; location: string | null; status: string }[];
  programs: { id: string; title: string }[];
  emails: { emailId: string; subject: string; status: string; sentAt: string | null; createdAt: string; recipientStatus: string; errorMessage: string | null }[];
  history: { id: string; action: string; label: string; createdAt: string }[];
};

export default function ParticipantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<Detail>(`/participants/${id}`);
  const [tab, setTab] = useState<"formations" | "emails" | "programmes" | "historique">("formations");
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <Loading label="Ouverture de la fiche…" />;
  if (error || !data) {
    return (
      <div className="stack">
        <Notice tone="danger">{error ?? "Participant introuvable."}</Notice>
        <Link href="/participants" className="btn btn-secondary" style={{ width: "fit-content" }}><ArrowLeft size={16} /> Retour</Link>
      </div>
    );
  }

  const p = data.participant;
  const fullName = `${p.firstName} ${p.lastName}`;

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/participants/${p.id}`);
      toast.success("Fiche supprimée.");
      router.push("/participants");
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <Link href="/participants" className="small-muted" style={{ display: "inline-flex", alignItems: "center", gap: 6, width: "fit-content" }}>
        <ArrowLeft size={14} /> Participants
      </Link>
      <PageHeader
        eyebrow="Fiche participant"
        title={fullName}
        subtitle={[p.jobTitle, p.companyName, p.department].filter(Boolean).join(" · ") || "Informations à compléter"}
        actions={
          <>
            <Btn variant="navy" icon={Mail} disabled={!p.email} onClick={() => router.push(`/emails/new?participantIds=${p.id}`)}>Envoyer un email</Btn>
            <Btn variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Modifier</Btn>
            <Btn variant="danger" icon={Trash2} onClick={() => setConfirmDelete(true)}>Supprimer</Btn>
          </>
        }
      />

      <div className="grid grid-kpi">
        <Card hover><div className="row" style={{ gap: 12 }}><GraduationCap size={20} color="#1b3a6b" /><div><div className="kpi-value" style={{ fontSize: 24 }}>{data.trainings.length}</div><div className="kpi-label" style={{ marginTop: 2 }}>Formations suivies</div></div></div></Card>
        <Card hover><div className="row" style={{ gap: 12 }}><CalendarDays size={20} color="#e85d25" /><div><div className="kpi-value" style={{ fontSize: 24 }}>{data.upcomingSessions.length}</div><div className="kpi-label" style={{ marginTop: 2 }}>Sessions à venir</div></div></div></Card>
        <Card hover><div className="row" style={{ gap: 12 }}><Mail size={20} color="#1b3a6b" /><div><div className="kpi-value" style={{ fontSize: 24 }}>{data.emails.length}</div><div className="kpi-label" style={{ marginTop: 2 }}>Emails reçus</div></div></div></Card>
      </div>

      <div className="grid grid-2">
        <Card pad={false}>
          <CardHead title="Informations personnelles" icon={Building2} />
          <div className="card-body">
            <dl className="kv">
              <dt>Email</dt><dd>{p.email ?? <Badge tone="warning">Non renseigné</Badge>}</dd>
              <dt>Téléphone</dt><dd>{p.phone ?? "—"}</dd>
              <dt>Entreprise</dt><dd>{p.companyName ?? "—"}</dd>
              <dt>Fonction</dt><dd>{p.jobTitle ?? "—"}</dd>
              <dt>Département</dt><dd>{p.department ?? "—"}</dd>
              <dt>Groupes</dt>
              <dd>
                {data.groups.length ? (
                  <span className="tag-list">{data.groups.map((g) => <Badge key={g.id} tone="primary">{g.name}</Badge>)}</span>
                ) : (
                  "Aucun groupe"
                )}
              </dd>
              <dt>Origine</dt><dd>{p.importBatch ? `Import : ${p.importBatch}` : "Saisie manuelle"}</dd>
              <dt>Créé le</dt><dd>{fmtDate(p.createdAt)}</dd>
            </dl>
            {p.notes && (
              <>
                <div className="divider" />
                <p className="muted-text" style={{ whiteSpace: "pre-line" }}>{p.notes}</p>
              </>
            )}
          </div>
        </Card>

        <Card pad={false}>
          <CardHead title="Sessions à venir" icon={CalendarDays} />
          <div className="card-body">
            {data.upcomingSessions.length === 0 && <p className="small-muted" style={{ marginTop: 0 }}>Aucune session planifiée à venir.</p>}
            {data.upcomingSessions.map((s, i) => (
              <div key={i} className="list-item">
                <div className="date-chip">
                  <b>{new Date(`${s.date}T12:00:00`).getDate()}</b>
                  <span>{new Date(`${s.date}T12:00:00`).toLocaleDateString("fr-FR", { month: "short" })}</span>
                </div>
                <div className="li-main">
                  <div className="li-title">{s.title}</div>
                  <div className="li-sub">{fmtTime(s.startTime)} – {fmtTime(s.endTime)}{s.location ? ` · ${s.location}` : ""}</div>
                </div>
                <StatusBadge map={TRAINING_STATUS_META} value={s.status} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "formations", label: "Formations", icon: GraduationCap, count: data.trainings.length },
          { value: "emails", label: "Emails", icon: Mail, count: data.emails.length },
          { value: "programmes", label: "Programmes", icon: UsersRound, count: data.programs.length },
          { value: "historique", label: "Historique", icon: History, count: data.history.length },
        ]}
      />

      {tab === "formations" && (
        <Card pad={false}>
          {data.trainings.length === 0 ? (
            <div className="card-body"><Empty icon={GraduationCap} title="Aucune formation" text="Ce participant n'est inscrit à aucune formation." /></div>
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Formation</th><th>Statut formation</th><th>Statut participant</th><th>Programme</th><th>Inscrit le</th></tr></thead>
                <tbody>
                  {data.trainings.map((t) => (
                    <tr key={t.id} className="clickable" onClick={() => router.push(`/trainings/${t.id}`)}>
                      <td className="strong">{t.title}</td>
                      <td><StatusBadge map={TRAINING_STATUS_META} value={t.status} /></td>
                      <td><Badge tone={t.participantStatus === "present" ? "success" : "neutral"}>{t.participantStatus}</Badge></td>
                      <td>{t.programTitle ?? "—"}</td>
                      <td className="mono">{fmtDate(t.enrolledAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "emails" && (
        <Card pad={false}>
          {data.emails.length === 0 ? (
            <div className="card-body"><Empty icon={Mail} title="Aucun email" text="Aucun email n'a encore été adressé à ce participant." /></div>
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Objet</th><th>Statut de l'envoi</th><th>Statut destinataire</th><th>Date</th></tr></thead>
                <tbody>
                  {data.emails.map((e) => (
                    <tr key={e.emailId} className="clickable" onClick={() => router.push(`/emails/${e.emailId}`)}>
                      <td className="strong">{e.subject}</td>
                      <td><StatusBadge map={EMAIL_STATUS_META} value={e.status} /></td>
                      <td>
                        <StatusBadge map={RECIPIENT_STATUS_META} value={e.recipientStatus} />
                        {e.errorMessage && <div className="cell-sub" style={{ color: "var(--danger)" }}>{e.errorMessage}</div>}
                      </td>
                      <td className="mono">{fmtDateTime(e.sentAt ?? e.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === "programmes" && (
        <Card pad={false}>
          <div className="card-body">
            {data.programs.length === 0 && <Empty icon={UsersRound} title="Aucun programme" text="Les programmes des formations suivies apparaîtront ici." />}
            {data.programs.map((pr) => (
              <Link key={pr.id} href={`/programs/${pr.id}`} className="list-item">
                <div className="li-main"><div className="li-title">{pr.title}</div></div>
                <Badge tone="info">Ouvrir</Badge>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {tab === "historique" && (
        <Card pad={false}>
          <div className="card-body">
            {data.history.length === 0 && <p className="small-muted" style={{ marginTop: 0 }}>Aucune activité enregistrée.</p>}
            <div className="timeline">
              {data.history.map((h) => (
                <div key={h.id} className="timeline-item">
                  <div className="tl-text">{h.label}</div>
                  <div className="tl-date">{fmtDateTime(h.createdAt)} · {h.action}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      <ParticipantFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={() => reload()}
        initial={{ id: p.id, firstName: p.firstName, lastName: p.lastName, email: p.email, phone: p.phone, companyName: p.companyName, jobTitle: p.jobTitle, department: p.department, notes: p.notes }}
      />
      <ConfirmModal
        open={confirmDelete}
        danger
        loading={busy}
        title="Supprimer cette fiche participant ?"
        confirmLabel="Supprimer"
        message={`${fullName} sera retiré de toutes les formations et groupes. Cette action est irréversible.`}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
