"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Download, FileSignature, GraduationCap, Users } from "lucide-react";
import { api, programExportUrl, trainingPdfUrl } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { TRAINING_STATUS_META, fmtDate } from "@/shared/format";
import { Badge, Card, CardHead, Empty, KpiCard, Loading, Notice, PageHeader, Segmented, StatusBadge } from "@/components/ui";

type TrainingRow = {
  id: string;
  title: string;
  status: string;
  companyName: string | null;
  trainerName: string | null;
  programId?: string | null;
  sessionsCount: number;
  participantsCount: number;
  nextDate: string | null;
  firstDate: string | null;
};

type TrainingDetail = {
  training: { id: string; title: string; programId: string | null };
  participants: { id: string; firstName: string; lastName: string }[];
  sessions: { id: string }[];
};

export default function ReportsPage() {
  const [tab, setTab] = useState<"administratifs" | "rapports">("administratifs");
  const [trainingId, setTrainingId] = useState("");
  const [participantId, setParticipantId] = useState("");
  const trainings = useApi<{ trainings: TrainingRow[] }>("/trainings");
  const detail = useApi<TrainingDetail>(trainingId ? `/trainings/${trainingId}` : null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "rapports") setTab("rapports");
  }, []);

  useEffect(() => {
    setParticipantId("");
  }, [trainingId]);

  const rows = trainings.data?.trainings ?? [];
  const finished = rows.filter((r) => r.status === "terminee").length;
  const enrolled = rows.reduce((a, r) => a + r.participantsCount, 0);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`.rep-layout { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 18px; align-items: start; } @media (max-width: 1000px) { .rep-layout { grid-template-columns: 1fr; } }`}</style>
      <PageHeader
        eyebrow="Documents et rapports"
        title="Documents administratifs & rapports"
        subtitle="Listes de présence, convocations, attestations et rapports sont générés à partir des données enregistrées. Ils ne sont jamais signés automatiquement."
        actions={
          <Segmented<"administratifs" | "rapports">
            value={tab}
            onChange={setTab}
            options={[
              { value: "administratifs", label: "Documents administratifs" },
              { value: "rapports", label: "Rapports" },
            ]}
          />
        }
      />

      {tab === "administratifs" && (
        <div className="rep-layout">
          <Card pad={false}>
            <CardHead title="Choisir une formation" icon={GraduationCap} subtitle="Les documents sont calculés à partir des sessions, participants et programme enregistrés." />
            <div className="card-body">
              {trainings.loading && !trainings.data ? (
                <Loading />
              ) : rows.length === 0 ? (
                <Empty icon={GraduationCap} title="Aucune formation" text="Créez une formation pour générer ses documents." action={<Link href="/trainings/new" className="btn btn-primary">Créer une formation</Link>} />
              ) : (
                <select className="select" value={trainingId} onChange={(e) => setTrainingId(e.target.value)} aria-label="Formation">
                  <option value="">— Choisir une formation —</option>
                  {rows.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
                </select>
              )}
            </div>
          </Card>

          <Card pad={false}>
            <CardHead title="Documents disponibles" icon={FileSignature} />
            <div className="card-body stack" style={{ gap: 10 }}>
              {!trainingId && <Notice tone="neutral">Sélectionnez une formation pour afficher les documents disponibles.</Notice>}
              {trainingId && detail.loading && !detail.data && <Loading />}
              {trainingId && detail.data && (
                <>
                  <a className="btn btn-secondary" style={{ justifyContent: "flex-start" }} href={trainingPdfUrl(trainingId, "presence")}>
                    <Download size={15} /> Liste de présence — {detail.data.participants.length} participant(s)
                  </a>
                  <a className="btn btn-secondary" style={{ justifyContent: "flex-start" }} href={trainingPdfUrl(trainingId, "rapport")}>
                    <Download size={15} /> Rapport de formation
                  </a>
                  {detail.data.training.programId && (
                    <>
                      <a className="btn btn-secondary" style={{ justifyContent: "flex-start" }} href={programExportUrl(detail.data.training.programId, "pdf")}>
                        <Download size={15} /> Programme de formation (PDF)
                      </a>
                      <a className="btn btn-secondary" style={{ justifyContent: "flex-start" }} href={programExportUrl(detail.data.training.programId, "docx")}>
                        <Download size={15} /> Programme de formation (Word)
                      </a>
                    </>
                  )}
                  <div className="divider" />
                  <label className="small-muted" style={{ fontWeight: 650 }}>Documents individuels — choisir un participant</label>
                  <select className="select" value={participantId} onChange={(e) => setParticipantId(e.target.value)} disabled={detail.data.participants.length === 0}>
                    <option value="">— Participant —</option>
                    {detail.data.participants.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}
                  </select>
                  <div className="row">
                    <a
                      className="btn btn-secondary"
                      style={{ pointerEvents: participantId ? "auto" : "none", opacity: participantId ? 1 : 0.5 }}
                      href={participantId ? trainingPdfUrl(trainingId, "convocation", participantId) : "#"}
                    >
                      <Users size={15} /> Convocation
                    </a>
                    <a
                      className="btn btn-secondary"
                      style={{ pointerEvents: participantId ? "auto" : "none", opacity: participantId ? 1 : 0.5 }}
                      href={participantId ? trainingPdfUrl(trainingId, "attestation", participantId) : "#"}
                    >
                      <FileSignature size={15} /> Attestation
                    </a>
                  </div>
                  {detail.data.participants.length === 0 && <p className="small-muted" style={{ margin: 0 }}>Inscrivez des participants pour générer convocations et attestations.</p>}
                </>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === "rapports" && (
        <>
          <div className="grid grid-kpi">
            <KpiCard icon={GraduationCap} label="Formations" value={rows.length} />
            <KpiCard icon={ClipboardList} label="Formations terminées" value={finished} accent />
            <KpiCard icon={Users} label="Inscriptions cumulées" value={enrolled} />
          </div>
          <Card pad={false}>
            <CardHead title="Rapports par formation" subtitle="Synthèse des sessions, inscriptions et statut. Le rapport PDF détaille les données." icon={ClipboardList} />
            {rows.length === 0 ? (
              <div className="card-body"><Empty icon={ClipboardList} title="Aucun rapport disponible" text="Les rapports apparaissent dès qu'une formation existe." /></div>
            ) : (
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>Formation</th><th>Statut</th><th>Entreprise</th><th>Formateur</th><th>Sessions</th><th>Participants</th><th>Première session</th><th /></tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td><Link href={`/trainings/${r.id}`} className="strong">{r.title}</Link></td>
                        <td><StatusBadge map={TRAINING_STATUS_META} value={r.status} /></td>
                        <td>{r.companyName ?? "—"}</td>
                        <td>{r.trainerName ?? "—"}</td>
                        <td><Badge tone="neutral">{r.sessionsCount}</Badge></td>
                        <td>{r.participantsCount}</td>
                        <td className="mono">{r.firstDate ? fmtDate(r.firstDate) : "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          <a className="btn btn-secondary btn-sm" href={trainingPdfUrl(r.id, "rapport")}><Download size={13} /> Rapport PDF</a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
