"use client";

import { useState } from "react";
import { KeyRound, ShieldCheck, Users } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { fmtDateTime } from "@/shared/format";
import { Avatar, Btn, Card, CardHead, Empty, Field, Loading, Notice, PageHeader, useToast } from "@/components/ui";

type User = { id: string; name: string; email: string; role: string; lastLoginAt: string | null; createdAt: string };

export default function UsersPage() {
  const toast = useToast();
  const { data, loading, error } = useApi<{ users: User[] }>("/users");
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const changePassword = async () => {
    setFieldError(null);
    if (form.newPassword.length < 10) return setFieldError("Le nouveau mot de passe doit contenir au moins 10 caractères.");
    if (form.newPassword !== form.confirm) return setFieldError("La confirmation ne correspond pas.");
    setBusy(true);
    try {
      await api.post("/auth/password", { currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success("Mot de passe modifié.");
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (e) {
      setFieldError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`.usr-layout { display: grid; grid-template-columns: minmax(0,1.3fr) minmax(0,1fr); gap: 18px; align-items: start; } @media (max-width: 1000px) { .usr-layout { grid-template-columns: 1fr; } }`}</style>
      <PageHeader
        eyebrow="Administration"
        title="Utilisateurs"
        subtitle="Comptes ayant accès au back-office. Il n'existe aucune inscription publique : les administrateurs sont créés par l'équipe technique."
      />
      <div className="usr-layout">
        <Card pad={false}>
          <CardHead title="Comptes administrateurs" icon={Users} />
          {loading && !data ? (
            <Loading />
          ) : error ? (
            <div className="card-body"><Notice tone="danger">{error}</Notice></div>
          ) : (data?.users ?? []).length === 0 ? (
            <div className="card-body"><Empty icon={Users} title="Aucun utilisateur" text="Exécutez scripts/create-admin.mjs pour créer le compte principal." /></div>
          ) : (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Dernière connexion</th></tr></thead>
                <tbody>
                  {(data?.users ?? []).map((u) => (
                    <tr key={u.id}>
                      <td><div className="avatar-row"><Avatar name={u.name} small /><span className="strong">{u.name}</span></div></td>
                      <td>{u.email}</td>
                      <td><span className="badge badge-primary"><ShieldCheck size={11} /> {u.role === "admin" ? "Administrateur" : u.role}</span></td>
                      <td className="mono">{u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : "Jamais"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card pad={false}>
          <CardHead title="Modifier mon mot de passe" icon={KeyRound} />
          <div className="card-body">
            {fieldError && <Notice tone="danger">{fieldError}</Notice>}
            <Field label="Mot de passe actuel" required>
              <input className="input" type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
            </Field>
            <Field label="Nouveau mot de passe" required hint="10 caractères minimum.">
              <input className="input" type="password" autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
            </Field>
            <Field label="Confirmation" required>
              <input className="input" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
            </Field>
            <Btn variant="primary" loading={busy} disabled={!form.currentPassword || !form.newPassword} onClick={changePassword}>Mettre à jour</Btn>
          </div>
        </Card>
      </div>
    </div>
  );
}
