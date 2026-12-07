"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, UserMinus, UserPlus, UsersRound } from "lucide-react";
import { api } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { Badge, Btn, Card, CardHead, ConfirmModal, Empty, Field, Loading, Modal, Notice, PageHeader, SearchBox, useToast } from "@/components/ui";
import { ParticipantPicker, type PickedParticipant } from "@/components/participant-picker";
import { cx } from "@/components/ui";

type Group = { id: string; name: string; description: string | null; memberCount: number };
type Member = { id: string; firstName: string; lastName: string; email: string | null; companyName: string | null; jobTitle: string | null };

export default function GroupsPage() {
  const toast = useToast();
  const groups = useApi<{ groups: Group[] }>("/groups");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Partial<Group> | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const detail = useApi<{ group: Group; members: Member[] }>(activeId ? `/groups/${activeId}` : null);
  const list = (groups.data?.groups ?? []).filter((g) => g.name.toLowerCase().includes(q.toLowerCase()));
  const selected = detail.data?.group ?? null;

  const saveGroup = async () => {
    if (!editing?.name?.trim()) return;
    setBusy(true);
    try {
      if (editing.id) await api.patch(`/groups/${editing.id}`, { name: editing.name, description: editing.description ?? null });
      else {
        const res = await api.post<{ group: Group }>("/groups", { name: editing.name, description: editing.description ?? null });
        setActiveId(res.group.id);
      }
      toast.success(editing.id ? "Groupe mis à jour." : "Groupe créé.");
      setEditing(null);
      groups.reload();
      detail.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const deleteGroup = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await api.del(`/groups/${selected.id}`);
      toast.success("Groupe supprimé. Les participants restent enregistrés.");
      setDeleting(false);
      setActiveId(null);
      groups.reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const addMembers = async (list: PickedParticipant[]) => {
    if (!selected) return;
    try {
      await api.post(`/groups/${selected.id}/members`, { participantIds: list.map((p) => p.id) });
      toast.success(`${list.length} participant(s) ajouté(s) au groupe.`);
      detail.reload();
      groups.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const removeMember = async (pid: string) => {
    if (!selected) return;
    try {
      await api.post(`/groups/${selected.id}/remove-members`, { participantIds: [pid] });
      detail.reload();
      groups.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`.groups-layout { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 18px; align-items: start; } @media (max-width: 1000px) { .groups-layout { grid-template-columns: 1fr; } }`}</style>
      <PageHeader
        eyebrow="Gestion des formations"
        title="Groupes de participants"
        subtitle="Regroupez les participants (Groupe 1, Formation Leadership, promotion…) pour inscrire ou contacter une équipe en un geste."
        actions={<Btn variant="primary" icon={Plus} onClick={() => setEditing({ name: "", description: "" })}>Nouveau groupe</Btn>}
      />

      <div className="groups-layout">
        <Card pad={false}>
          <div style={{ padding: 16 }}>
            <SearchBox value={q} onChange={setQ} placeholder="Rechercher un groupe…" />
          </div>
          {groups.loading && !groups.data ? (
            <Loading />
          ) : list.length === 0 ? (
            <div style={{ padding: 16 }}>
              <Empty icon={UsersRound} title="Aucun groupe" text="Créez un groupe pour regrouper vos participants." />
            </div>
          ) : (
            <div style={{ padding: "0 10px 12px" }}>
              {list.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setActiveId(g.id)}
                  className={cx("doc-side-item")}
                  style={{
                    margin: "2px 0",
                    padding: "12px 12px",
                    background: activeId === g.id ? "#eef2fa" : undefined,
                    boxShadow: activeId === g.id ? "inset 3px 0 0 var(--orange)" : undefined,
                    color: activeId === g.id ? "var(--navy)" : undefined,
                  }}
                >
                  <UsersRound size={17} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 650, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name}</span>
                    <span className="small-muted">{g.description ?? "Sans description"}</span>
                  </span>
                  <span className="n">{g.memberCount}</span>
                </button>
              ))}
            </div>
          )}
        </Card>

        <div>
          {!selected ? (
            <Card>
              <Empty icon={UsersRound} title="Sélectionnez un groupe" text="Choisissez un groupe à gauche pour voir ses membres, en ajouter ou le modifier." />
            </Card>
          ) : (
            <Card pad={false}>
              <CardHead
                title={selected.name}
                subtitle={selected.description ?? `${selected.memberCount} membre(s)`}
                icon={UsersRound}
                actions={
                  <>
                    <Btn variant="secondary" small icon={Pencil} onClick={() => setEditing({ ...selected })}>Modifier</Btn>
                    <Btn variant="danger" small icon={Trash2} onClick={() => setDeleting(true)}>Supprimer</Btn>
                    <Btn variant="primary" small icon={UserPlus} onClick={() => setPickerOpen(true)}>Ajouter des membres</Btn>
                  </>
                }
              />
              {detail.loading && !detail.data ? (
                <Loading />
              ) : (detail.data?.members ?? []).length === 0 ? (
                <div className="card-body">
                  <Empty icon={UserPlus} title="Groupe vide" text="Ajoutez des participants individuellement, par liste importée ou par groupe existant." action={<Btn variant="primary" icon={UserPlus} onClick={() => setPickerOpen(true)}>Ajouter des membres</Btn>} />
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="tbl">
                    <thead><tr><th>Participant</th><th>Entreprise</th><th>Fonction</th><th>Email</th><th /></tr></thead>
                    <tbody>
                      {detail.data!.members.map((m) => (
                        <tr key={m.id}>
                          <td className="strong">{m.firstName} {m.lastName}</td>
                          <td>{m.companyName ?? "—"}</td>
                          <td>{m.jobTitle ?? "—"}</td>
                          <td>{m.email ?? <Badge tone="warning">Aucun email</Badge>}</td>
                          <td style={{ textAlign: "right" }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => removeMember(m.id)} aria-label="Retirer du groupe">
                              <UserMinus size={14} /> Retirer
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? "Modifier le groupe" : "Nouveau groupe"}
        width={480}
        footer={
          <>
            <Btn variant="secondary" onClick={() => setEditing(null)}>Annuler</Btn>
            <Btn variant="primary" loading={busy} disabled={!editing?.name?.trim()} onClick={saveGroup}>Enregistrer</Btn>
          </>
        }
      >
        <Field label="Nom du groupe" required hint="Exemples : Groupe 1, Formation Leadership, Promotion 2026.">
          <input className="input" value={editing?.name ?? ""} onChange={(e) => setEditing((g) => ({ ...g, name: e.target.value }))} autoFocus />
        </Field>
        <Field label="Description">
          <textarea className="textarea" rows={3} value={editing?.description ?? ""} onChange={(e) => setEditing((g) => ({ ...g, description: e.target.value }))} />
        </Field>
      </Modal>

      <ParticipantPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={`Ajouter des membres à « ${selected?.name ?? ""} »`}
        confirmLabel="Ajouter au groupe"
        excludeIds={(detail.data?.members ?? []).map((m) => m.id)}
        onConfirm={addMembers}
      />

      <ConfirmModal
        open={deleting}
        danger
        loading={busy}
        title="Supprimer ce groupe ?"
        confirmLabel="Supprimer le groupe"
        message="Le groupe sera supprimé. Les participants et leurs inscriptions aux formations sont conservés."
        onConfirm={deleteGroup}
        onCancel={() => setDeleting(false)}
      />
      {deleting && <Notice tone="neutral">{selected?.name}</Notice>}
    </div>
  );
}
