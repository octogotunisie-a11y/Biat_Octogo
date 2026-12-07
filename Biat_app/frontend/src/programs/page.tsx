"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Copy, FileText, Plus, Sparkles, Trash2, User } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { DOMAINS, PROGRAM_STATUS_META, PROGRAM_STATUS_VALUES, fmtDate, fmtDuration } from "@/shared/format";
import { Badge, Btn, Card, ConfirmModal, Empty, Loading, Notice, PageHeader, SearchBox, StatusBadge, useDebounced, useToast } from "@/components/ui";

type ProgramRow = {
  id: string;
  title: string;
  domain: string | null;
  durationHours: number | null;
  status: string;
  author: string | null;
  sourcesCount: number;
  trainingId: string | null;
  trainingTitle: string | null;
  generationMode: string;
  currentVersion: number;
  updatedAt: string;
};

export default function ProgramsPage() {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [status, setStatus] = useState("");
  const [domain, setDomain] = useState("");
  const [sort, setSort] = useState("recent");
  const [deleting, setDeleting] = useState<ProgramRow | null>(null);
  const [busy, setBusy] = useState(false);

  const params = new URLSearchParams({ sort });
  if (dq) params.set("q", dq);
  if (status) params.set("status", status);
  if (domain) params.set("domain", domain);
  const { data, error, loading, reload } = useApi<{ programs: ProgramRow[] }>(`/programs?${params.toString()}`);
  const rows = data?.programs ?? [];

  const duplicate = async (p: ProgramRow) => {
    try {
      const res = await api.post<{ program: { id: string } }>(`/programs/${p.id}/duplicate`);
      toast.success("Programme dupliqué.");
      router.push(`/programs/${res.program.id}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const locked = ["valide", "envoye"].includes(deleting.status);
      await api.del(`/programs/${deleting.id}${locked ? "?confirm=1" : ""}`);
      toast.success("Programme supprimé.");
      setDeleting(null);
      reload();
    } catch (e) {
      toast.error((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Gestion pédagogique"
        title="Mes programmes"
        subtitle="Programmes générés, en cours de validation ou envoyés. Chaque version est conservée avant modification."
        actions={
          <Btn variant="primary" icon={Sparkles} onClick={() => router.push("/programs/new")}>
            Générer un programme
          </Btn>
        }
      />

      <Card pad={false}>
        <div className="toolbar" style={{ padding: 16, marginBottom: 0 }}>
          <SearchBox value={q} onChange={setQ} placeholder="Rechercher un programme…" />
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Statut">
            <option value="">Tous les statuts</option>
            {PROGRAM_STATUS_VALUES.map((s) => (
              <option key={s} value={s}>{PROGRAM_STATUS_META[s].label}</option>
            ))}
          </select>
          <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domaine">
            <option value="">Tous les domaines</option>
            {DOMAINS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Tri">
            <option value="recent">Récemment modifiés</option>
            <option value="created">Date de création</option>
            <option value="title">Nom (A → Z)</option>
            <option value="status">Statut</option>
          </select>
        </div>

        {loading && !data ? (
          <Loading label="Chargement des programmes…" />
        ) : error ? (
          <div style={{ padding: 16 }}><Notice tone="danger">{error}</Notice></div>
        ) : rows.length === 0 ? (
          <div style={{ padding: 16 }}>
            <Empty
              icon={BookOpen}
              title={q || status || domain ? "Aucun programme ne correspond aux filtres" : "Aucun programme pour le moment"}
              text="Générez un programme à partir de vos documents sources : il apparaîtra ici, prêt à être relu, validé puis envoyé."
              action={<Btn variant="primary" icon={Sparkles} onClick={() => router.push("/programs/new")}>Générer un programme</Btn>}
            />
          </div>
        ) : (
          <div className="table-wrap" style={{ borderTop: "1px solid var(--line-2)" }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Programme</th>
                  <th>Domaine</th>
                  <th>Durée</th>
                  <th>Statut</th>
                  <th>Documents sources</th>
                  <th>Auteur</th>
                  <th>Formation associée</th>
                  <th>Mis à jour</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="clickable" onClick={() => router.push(`/programs/${p.id}`)}>
                    <td>
                      <div className="strong" style={{ maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.title}</div>
                      <div className="cell-sub">
                        {p.generationMode === "ia" ? "Généré par moteur IA" : p.generationMode === "assemblage" ? "Assemblage des sources" : "Rédaction manuelle"} · v{p.currentVersion}
                      </div>
                    </td>
                    <td>{p.domain ?? <span className="small-muted">—</span>}</td>
                    <td className="mono">{fmtDuration(p.durationHours)}</td>
                    <td><StatusBadge map={PROGRAM_STATUS_META} value={p.status} /></td>
                    <td>
                      <Badge tone={p.sourcesCount > 0 ? "info" : "neutral"}>
                        <FileText size={11} /> {p.sourcesCount}
                      </Badge>
                    </td>
                    <td>
                      <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        <User size={13} color="#94a3b8" /> {p.author ?? "—"}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {p.trainingId ? (
                        <Link href={`/trainings/${p.trainingId}`} className="strong" style={{ color: "var(--navy-2)" }}>
                          {p.trainingTitle}
                        </Link>
                      ) : (
                        <span className="small-muted">Non associé</span>
                      )}
                    </td>
                    <td className="mono">{fmtDate(p.updatedAt)}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="actions">
                        <button className="btn btn-secondary btn-sm btn-icon" title="Dupliquer" aria-label="Dupliquer" onClick={() => duplicate(p)}>
                          <Copy size={14} />
                        </button>
                        <button className="btn btn-danger btn-sm btn-icon" title="Supprimer" aria-label="Supprimer" onClick={() => setDeleting(p)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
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
        title="Supprimer le programme ?"
        confirmLabel="Supprimer"
        message={
          <>
            « {deleting?.title} » sera supprimé ainsi que son historique de versions.
            {deleting && ["valide", "envoye"].includes(deleting.status) && (
              <strong style={{ display: "block", marginTop: 8, color: "var(--danger)" }}>Ce programme est validé ou envoyé : la suppression est définitive.</strong>
            )}
          </>
        }
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
