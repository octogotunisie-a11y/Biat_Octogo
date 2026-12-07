"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Mail, Plus, Upload, UserPlus, Users, UsersRound, Trash2, GraduationCap } from "lucide-react";
import { api, ApiError, csvExportUrl } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { fmtDate } from "@/shared/format";
import { Badge, Btn, Card, ConfirmModal, Empty, Loading, Notice, PageHeader, SearchBox, useDebounced, useToast } from "@/components/ui";
import { ParticipantFormModal } from "@/components/participant-form";

type Row = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  department: string | null;
  importBatch: string | null;
  companyId: string | null;
  companyName: string | null;
  createdAt: string;
};

export default function ParticipantsPage() {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 250);
  const [companyId, setCompanyId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [batch, setBatch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [formOpen, setFormOpen] = useState(false);
  const [bulkGroup, setBulkGroup] = useState("");
  const [bulkTraining, setBulkTraining] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const params = new URLSearchParams();
  if (dq) params.set("q", dq);
  if (companyId) params.set("companyId", companyId);
  if (groupId) params.set("groupId", groupId);
  if (batch) params.set("importBatch", batch);
  const list = useApi<{ participants: Row[] }>(`/participants?${params.toString()}`);
  const companies = useApi<{ companies: { id: string; name: string }[] }>("/companies");
  const groups = useApi<{ groups: { id: string; name: string; memberCount: number }[] }>("/groups");
  const batches = useApi<{ batches: { importBatch: string; count: number }[] }>("/participants/recent-batches");
  const trainings = useApi<{ trainings: { id: string; title: string }[] }>("/trainings");
  const rows = list.data?.participants ?? [];

  useEffect(() => {
    if (window.location.search.includes("new=1")) setFormOpen(true);
  }, []);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)));

  const addToGroup = async () => {
    if (!bulkGroup || selected.size === 0) return;
    setBusy(true);
    try {
      await api.post(`/groups/${bulkGroup}/members`, { participantIds: Array.from(selected) });
      toast.success(`${selected.size} participant(s) ajouté(s) au groupe.`);
      setBulkGroup("");
      groups.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const enrollSelected = async () => {
    if (!bulkTraining || selected.size === 0) return;
    setBusy(true);
    const ids = Array.from(selected);
    try {
      const res = await api.post<{ added: number }>(`/trainings/${bulkTraining}/participants`, { participantIds: ids });
      toast.success(`${res.added} participant(s) inscrit(s).`);
      setBulkTraining("");
    } catch (e) {
      const err = e as ApiError;
      const count = (err.details as { conflicts?: unknown[] } | undefined)?.conflicts?.length ?? 0;
      if (err.status === 409 && window.confirm(`${count} conflit(s) détecté(s) (double inscription ou chevauchement). Inscrire quand même ?`)) {
        const res = await api.post<{ added: number }>(`/trainings/${bulkTraining}/participants`, { participantIds: ids, force: true });
        toast.success(`${res.added} participant(s) inscrit(s) malgré les conflits.`);
        setBulkTraining("");
      } else if (err.status !== 409) {
        toast.error(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const deleteSelected = async () => {
    setBusy(true);
    try {
      await Promise.all(Array.from(selected).map((id) => api.del(`/participants/${id}`)));
      toast.success(`${selected.size} fiche(s) supprimée(s).`);
      setSelected(new Set());
      setConfirmDelete(false);
      list.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Gestion des formations"
        title="Participants"
        subtitle="Une fiche unique par personne : inscriptions, sessions, emails envoyés et historique sont rattachés à chaque participant."
        actions={
          <>
            <Btn variant="secondary" icon={Download} onClick={() => (window.location.href = csvExportUrl("participants"))}>Exporter</Btn>
            <Btn variant="secondary" icon={Upload} onClick={() => router.push("/participants/import")}>Importer une liste</Btn>
            <Btn variant="primary" icon={UserPlus} onClick={() => setFormOpen(true)}>Ajouter un participant</Btn>
          </>
        }
      />

      <Card pad={false}>
        <div className="toolbar" style={{ padding: 16, marginBottom: 0 }}>
          <SearchBox value={q} onChange={setQ} placeholder="Rechercher par nom, email, entreprise…" />
          <select className="select" value={companyId} onChange={(e) => setCompanyId(e.target.value)} aria-label="Entreprise">
            <option value="">Toutes les entreprises</option>
            {(companies.data?.companies ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="select" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Groupe">
            <option value="">Tous les groupes</option>
            {(groups.data?.groups ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <select className="select" value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Liste importée">
            <option value="">Toutes les listes</option>
            {(batches.data?.batches ?? []).map((b) => <option key={b.importBatch} value={b.importBatch}>{b.importBatch}</option>)}
          </select>
        </div>

        {selected.size > 0 && (
          <div className="row-between" style={{ margin: "16px 16px 0", padding: "12px 14px", borderRadius: 14, background: "#eef2fa", border: "1px solid #dbe4f3", gap: 10 }}>
            <strong style={{ color: "var(--navy)" }}>{selected.size} sélectionné(s)</strong>
            <div className="row">
              <select className="select" style={{ width: 200, height: 34 }} value={bulkGroup} onChange={(e) => setBulkGroup(e.target.value)} aria-label="Ajouter au groupe">
                <option value="">Ajouter à un groupe…</option>
                {(groups.data?.groups ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              <Btn variant="secondary" small icon={UsersRound} disabled={!bulkGroup} loading={busy} onClick={addToGroup}>Ajouter</Btn>
              <select className="select" style={{ width: 220, height: 34 }} value={bulkTraining} onChange={(e) => setBulkTraining(e.target.value)} aria-label="Inscrire à une formation">
                <option value="">Inscrire à une formation…</option>
                {(trainings.data?.trainings ?? []).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select>
              <Btn variant="secondary" small icon={GraduationCap} disabled={!bulkTraining} loading={busy} onClick={enrollSelected}>Inscrire</Btn>
              <Btn variant="secondary" small icon={Mail} onClick={() => router.push(`/emails/new?participantIds=${Array.from(selected).join(",")}`)}>Email</Btn>
              <Btn variant="danger" small icon={Trash2} onClick={() => setConfirmDelete(true)}>Supprimer</Btn>
            </div>
          </div>
        )}

        {list.loading && !list.data ? (
          <Loading label="Chargement des participants…" />
        ) : list.error ? (
          <div style={{ padding: 16 }}><Notice tone="danger">{list.error}</Notice></div>
        ) : rows.length === 0 ? (
          <div style={{ padding: 16 }}>
            <Empty
              icon={Users}
              title={q || companyId || groupId || batch ? "Aucun participant ne correspond à la recherche" : "Aucun participant enregistré"}
              text="Ajoutez une personne manuellement ou importez une liste Excel, CSV, Word ou PDF avec prévisualisation et contrôle des doublons."
              action={
                <>
                  <Btn variant="primary" icon={UserPlus} onClick={() => setFormOpen(true)}>Ajouter un participant</Btn>
                  <Btn variant="secondary" icon={Upload} onClick={() => router.push("/participants/import")}>Importer une liste</Btn>
                </>
              }
            />
          </div>
        ) : (
          <div className="table-wrap" style={{ borderTop: "1px solid var(--line-2)", marginTop: 16 }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th className="check-col"><input type="checkbox" checked={allChecked} onChange={toggleAll} aria-label="Tout sélectionner" /></th>
                  <th>Participant</th>
                  <th>Entreprise</th>
                  <th>Fonction</th>
                  <th>Email</th>
                  <th>Téléphone</th>
                  <th>Liste</th>
                  <th>Ajouté le</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={`clickable ${selected.has(r.id) ? "tbl-selected" : ""}`} onClick={() => router.push(`/participants/${r.id}`)}>
                    <td className="check-col" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label={`Sélectionner ${r.lastName}`} />
                    </td>
                    <td>
                      <div className="avatar-row">
                        <div className="avatar avatar-sm">{(r.firstName[0] ?? "") + (r.lastName[0] ?? "")}</div>
                        <div className="strong">{r.firstName} {r.lastName}</div>
                      </div>
                    </td>
                    <td>{r.companyName ?? <span className="small-muted">—</span>}</td>
                    <td>{r.jobTitle ?? <span className="small-muted">—</span>}</td>
                    <td>{r.email ?? <Badge tone="warning">Aucun email</Badge>}</td>
                    <td className="mono">{r.phone ?? "—"}</td>
                    <td>{r.importBatch ? <Badge tone="info">Import</Badge> : <Badge tone="neutral">Manuel</Badge>}</td>
                    <td className="mono">{fmtDate(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ParticipantFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={(id) => { list.reload(); router.push(`/participants/${id}`); }} />

      <ConfirmModal
        open={confirmDelete}
        danger
        loading={busy}
        title={`Supprimer ${selected.size} fiche(s) ?`}
        confirmLabel="Supprimer définitivement"
        message="Les inscriptions et l'historique de ces participants seront supprimés. Cette action est irréversible."
        onConfirm={deleteSelected}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
