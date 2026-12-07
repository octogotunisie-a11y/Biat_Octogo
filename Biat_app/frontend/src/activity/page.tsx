"use client";

import { useState } from "react";
import { Activity } from "lucide-react";
import { useApi } from "@/shared/use-api";
import { useDebounced } from "@/components/ui";
import { fmtDateTime } from "@/shared/format";
import { Badge, Card, Empty, Loading, Notice, PageHeader, SearchBox } from "@/components/ui";

type Act = { id: string; action: string; entityType: string; label: string; createdAt: string; actorName: string | null };

const ENTITY_LABELS: Record<string, string> = {
  participant: "Participant",
  training: "Formation",
  program: "Programme",
  document: "Document",
  folder: "Dossier",
  email: "Email",
  group: "Groupe",
  trainer: "Formateur",
  settings: "Paramètres",
  user: "Utilisateur",
};

const ACTION_TONE: Record<string, "success" | "info" | "warning" | "danger" | "primary" | "neutral"> = {
  creation: "success",
  import: "info",
  modification: "primary",
  suppression: "danger",
  envoi: "success",
  echec: "danger",
  planification: "info",
  deplacement: "warning",
  validation: "success",
  generation: "info",
};

export default function ActivityPage() {
  const [entity, setEntity] = useState("");
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const params = new URLSearchParams({ limit: "300" });
  if (entity) params.set("entityType", entity);
  if (dq) params.set("q", dq);
  const { data, error, loading } = useApi<{ activities: Act[] }>(`/activities?${params.toString()}`);
  const rows = data?.activities ?? [];

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Administration"
        title="Historique des activités"
        subtitle="Journal des actions importantes : imports, créations, modifications, suppressions, validations et envois. Conservé pour la traçabilité."
      />
      <Card pad={false}>
        <div className="toolbar" style={{ padding: 16, marginBottom: 0 }}>
          <SearchBox value={q} onChange={setQ} placeholder="Rechercher dans le journal…" />
          <select className="select" value={entity} onChange={(e) => setEntity(e.target.value)} aria-label="Type d'entité">
            <option value="">Toutes les entités</option>
            {Object.entries(ENTITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {loading && !data ? (
          <Loading label="Chargement du journal…" />
        ) : error ? (
          <div style={{ padding: 16 }}><Notice tone="danger">{error}</Notice></div>
        ) : rows.length === 0 ? (
          <div style={{ padding: 16 }}><Empty icon={Activity} title="Aucune activité" text="Les actions effectuées apparaîtront ici." /></div>
        ) : (
          <div className="table-wrap" style={{ borderTop: "1px solid var(--line-2)", marginTop: 16, maxHeight: 640, overflow: "auto" }}>
            <table className="tbl">
              <thead><tr><th>Date</th><th>Action</th><th>Entité</th><th>Description</th><th>Par</th></tr></thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td className="mono" style={{ whiteSpace: "nowrap" }}>{fmtDateTime(a.createdAt)}</td>
                    <td><Badge tone={ACTION_TONE[a.action] ?? "neutral"}>{a.action}</Badge></td>
                    <td>{ENTITY_LABELS[a.entityType] ?? a.entityType}</td>
                    <td>{a.label}</td>
                    <td className="small-muted">{a.actorName ?? "Système"}</td>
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
