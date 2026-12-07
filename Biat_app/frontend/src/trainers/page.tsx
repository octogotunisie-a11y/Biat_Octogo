"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { api } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { Badge, Btn, Card, ConfirmModal, Empty, Field, Loading, Modal, Notice, PageHeader, SearchBox, useToast } from "@/components/ui";

type Trainer = { id: string; firstName: string; lastName: string; email: string | null; phone: string | null; speciality: string | null; notes: string | null; sessionCount: number };
const EMPTY = { firstName: "", lastName: "", email: "", phone: "", speciality: "", notes: "" };

export default function TrainersPage() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi<{ trainers: Trainer[] }>("/trainers");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<(typeof EMPTY & { id?: string }) | null>(null);
  const [deleting, setDeleting] = useState<Trainer | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = (data?.trainers ?? []).filter((t) => `${t.firstName} ${t.lastName} ${t.speciality ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  const save = async () => {
    if (!editing) return;
    if (!editing.firstName.trim() || !editing.lastName.trim()) {
      toast.error("Le prénom et le nom sont obligatoires.");
      return;
    }
    setBusy(true);
    const body = { firstName: editing.firstName, lastName: editing.lastName, email: editing.email || "", phone: editing.phone || "", speciality: editing.speciality || "", notes: editing.notes || "" };
    try {
      if (editing.id) await api.patch(`/trainers/${editing.id}`, body);
      else await api.post("/trainers", body);
      toast.success(editing.id ? "Formateur mis à jour." : "Formateur ajouté.");
      setEditing(null);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.del(`/trainers/${deleting.id}`);
      toast.success("Formateur supprimé.");
      setDeleting(null);
      reload();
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
        title="Formateurs"
        subtitle="Référentiel des formateurs. Leur disponibilité est contrôlée automatiquement lors de la planification des sessions."
        actions={<Btn variant="primary" icon={Plus} onClick={() => setEditing({ ...EMPTY })}>Ajouter un formateur</Btn>}
      />
      <Card pad={false}>
        <div className="toolbar" style={{ padding: 16, marginBottom: 0 }}>
          <SearchBox value={q} onChange={setQ} placeholder="Rechercher un formateur…" />
        </div>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <div style={{ padding: 16 }}><Notice tone="danger">{error}</Notice></div>
        ) : rows.length === 0 ? (
          <div style={{ padding: 16 }}>
            <Empty icon={UserRound} title="Aucun formateur enregistré" text="Ajoutez vos formateurs internes ou externes pour les affecter aux sessions." action={<Btn variant="primary" icon={Plus} onClick={() => setEditing({ ...EMPTY })}>Ajouter un formateur</Btn>} />
          </div>
        ) : (
          <div className="table-wrap" style={{ marginTop: 16 }}>
            <table className="tbl">
              <thead><tr><th>Formateur</th><th>Spécialité</th><th>Email</th><th>Téléphone</th><th>Sessions</th><th /></tr></thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div className="avatar-row">
                        <div className="avatar avatar-sm">{(t.firstName[0] ?? "") + (t.lastName[0] ?? "")}</div>
                        <span className="strong">{t.firstName} {t.lastName}</span>
                      </div>
                    </td>
                    <td>{t.speciality ?? "—"}</td>
                    <td>{t.email ?? "—"}</td>
                    <td className="mono">{t.phone ?? "—"}</td>
                    <td><Badge tone={t.sessionCount ? "info" : "neutral"}>{t.sessionCount}</Badge></td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-secondary btn-sm btn-icon" aria-label="Modifier" onClick={() => setEditing({ id: t.id, firstName: t.firstName, lastName: t.lastName, email: t.email ?? "", phone: t.phone ?? "", speciality: t.speciality ?? "", notes: t.notes ?? "" })}><Pencil size={14} /></button>
                        <button className="btn btn-danger btn-sm btn-icon" aria-label="Supprimer" onClick={() => setDeleting(t)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Modifier le formateur" : "Nouveau formateur"}
        width={640}
        footer={
          <>
            <Btn variant="secondary" onClick={() => setEditing(null)}>Annuler</Btn>
            <Btn variant="primary" loading={busy} onClick={save}>Enregistrer</Btn>
          </>
        }
      >
        {editing && (
          <div className="form-grid">
            <Field label="Prénom" required><input className="input" value={editing.firstName} onChange={(e) => setEditing({ ...editing, firstName: e.target.value })} /></Field>
            <Field label="Nom" required><input className="input" value={editing.lastName} onChange={(e) => setEditing({ ...editing, lastName: e.target.value })} /></Field>
            <Field label="Email"><input className="input" type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></Field>
            <Field label="Téléphone"><input className="input" value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Field>
            <Field label="Spécialité" className="full"><input className="input" value={editing.speciality} onChange={(e) => setEditing({ ...editing, speciality: e.target.value })} /></Field>
            <Field label="Notes" className="full"><textarea className="textarea" rows={3} value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} /></Field>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={!!deleting}
        danger
        loading={busy}
        title="Supprimer ce formateur ?"
        confirmLabel="Supprimer"
        message={`${deleting?.firstName ?? ""} ${deleting?.lastName ?? ""} sera retiré des sessions planifiées (sans les supprimer).`}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
