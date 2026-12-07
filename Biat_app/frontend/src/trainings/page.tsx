"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, GraduationCap, Plus, Users } from "lucide-react";
import { useApi } from "@/shared/use-api";
import { DOMAINS, TRAINING_STATUS_META, TRAINING_STATUS_VALUES, fmtDate } from "@/shared/format";
import { Btn, Card, Empty, Loading, Notice, PageHeader, SearchBox, StatusBadge, useDebounced } from "@/components/ui";

type Row = {
  id: string;
  title: string;
  domain: string | null;
  status: string;
  companyName: string | null;
  trainerName: string | null;
  programTitle: string | null;
  sessionsCount: number;
  firstDate: string | null;
  nextDate: string | null;
  participantsCount: number;
  expectedParticipants: number;
};

export default function TrainingsPage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [status, setStatus] = useState("");
  const [domain, setDomain] = useState("");
  const params = new URLSearchParams();
  if (dq) params.set("q", dq);
  if (status) params.set("status", status);
  if (domain) params.set("domain", domain);
  const { data, error, loading } = useApi<{ trainings: Row[] }>(`/trainings?${params.toString()}`);
  const rows = data?.trainings ?? [];

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Gestion des formations"
        title="Toutes les formations"
        subtitle="Vue centrale de vos formations : statut, planning, formateur, entreprise et participants inscrits."
        actions={<Btn variant="primary" icon={Plus} onClick={() => router.push("/trainings/new")}>Créer une formation</Btn>}
      />

      <Card pad={false}>
        <div className="toolbar" style={{ padding: 16, marginBottom: 0 }}>
          <SearchBox value={q} onChange={setQ} placeholder="Rechercher une formation…" />
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Statut">
            <option value="">Tous les statuts</option>
            {TRAINING_STATUS_VALUES.map((s) => <option key={s} value={s}>{TRAINING_STATUS_META[s].label}</option>)}
          </select>
          <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domaine">
            <option value="">Tous les domaines</option>
            {DOMAINS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        {loading && !data ? (
          <Loading label="Chargement des formations…" />
        ) : error ? (
          <div style={{ padding: 16 }}><Notice tone="danger">{error}</Notice></div>
        ) : rows.length === 0 ? (
          <div style={{ padding: 16 }}>
            <Empty
              icon={GraduationCap}
              title={q || status || domain ? "Aucune formation ne correspond aux filtres" : "Aucune formation créée"}
              text="Créez votre première formation : intitulé, programme, formateur, dates et participants."
              action={<Btn variant="primary" icon={Plus} onClick={() => router.push("/trainings/new")}>Créer une formation</Btn>}
            />
          </div>
        ) : (
          <div className="table-wrap" style={{ borderTop: "1px solid var(--line-2)" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Formation</th>
                  <th>Statut</th>
                  <th>Prochaine session</th>
                  <th>Formateur</th>
                  <th>Entreprise</th>
                  <th>Programme</th>
                  <th>Participants</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="clickable" onClick={() => router.push(`/trainings/${t.id}`)}>
                    <td>
                      <div className="strong" style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</div>
                      <div className="cell-sub">{t.domain ?? "Domaine non renseigné"} · {t.sessionsCount} session(s)</div>
                    </td>
                    <td><StatusBadge map={TRAINING_STATUS_META} value={t.status} /></td>
                    <td>
                      {t.nextDate ? (
                        <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}><CalendarClock size={14} color="#e85d25" />{fmtDate(t.nextDate)}</span>
                      ) : (
                        <span className="small-muted">Aucune à venir</span>
                      )}
                    </td>
                    <td>{t.trainerName ?? <span className="small-muted">Non affecté</span>}</td>
                    <td>{t.companyName ?? <span className="small-muted">—</span>}</td>
                    <td>{t.programTitle ?? <span className="small-muted">—</span>}</td>
                    <td>
                      <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        <Users size={14} color="#94a3b8" /> {t.participantsCount}
                        {t.expectedParticipants ? <span className="small-muted"> / {t.expectedParticipants}</span> : null}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
