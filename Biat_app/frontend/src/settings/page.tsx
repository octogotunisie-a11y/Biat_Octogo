"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleX, Mail, PlugZap, Save, Settings as SettingsIcon, Sparkles } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { Badge, Btn, Card, CardHead, Field, Notice, PageHeader, useToast } from "@/components/ui";
import { RichEditor } from "@/components/rich-editor";

type Org = { organizationName: string; contactEmail: string | null; signatureHtml: string; footerText: string };
type Smtp = { configured: boolean; host: string | null; port: number; secure: boolean; authenticated: boolean; from: string | null };

export default function SettingsPage() {
  const toast = useToast();
  const { data, error, reload } = useApi<{ settings: Org; smtp: Smtp }>("/settings");
  const [form, setForm] = useState<Org>({ organizationName: "", contactEmail: "", signatureHtml: "", footerText: "" });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (data?.settings) setForm({ ...data.settings, contactEmail: data.settings.contactEmail ?? "" });
  }, [data]);

  const save = async () => {
    setFormError(null);
    if (form.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.contactEmail)) {
      setFormError("L'adresse de contact n'est pas valide.");
      return;
    }
    setSaving(true);
    try {
      await api.put("/settings", form);
      toast.success("Paramètres enregistrés.");
      reload();
    } catch (e) {
      setFormError((e as ApiError).message);
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.post<{ ok: boolean; message?: string; error?: string }>("/settings/smtp/verify");
      setTestResult({ ok: true, message: res.message ?? "Connexion SMTP vérifiée." });
    } catch (e) {
      setTestResult({ ok: false, message: (e as ApiError).message });
    } finally {
      setTesting(false);
    }
  };

  const smtp = data?.smtp;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`.set-layout { display: grid; grid-template-columns: minmax(0,1.4fr) minmax(0,1fr); gap: 18px; align-items: start; } @media (max-width: 1000px) { .set-layout { grid-template-columns: 1fr; } }`}</style>
      <PageHeader
        eyebrow="Administration"
        title="Paramètres"
        subtitle="Identité de l'organisation, signature des emails et état des services connectés. Les secrets (mots de passe SMTP, clés API) restent exclusivement dans le fichier .env du serveur."
        actions={<Btn variant="primary" icon={Save} loading={saving} onClick={save}>Enregistrer</Btn>}
      />
      {error && <Notice tone="danger">{error}</Notice>}
      {formError && <Notice tone="danger">{formError}</Notice>}

      <div className="set-layout">
        <Card pad={false}>
          <CardHead title="Organisation & signature" icon={SettingsIcon} />
          <div className="card-body">
            <div className="form-grid">
              <Field label="Nom de l'organisation">
                <input className="input" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} />
              </Field>
              <Field label="Email de contact" hint="Affiché dans les pieds de message.">
                <input className="input" type="email" value={form.contactEmail ?? ""} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
              </Field>
            </div>
            <Field label="Signature des emails">
              <RichEditor value={form.signatureHtml} onChange={(html) => setForm({ ...form, signatureHtml: html })} minHeight={160} placeholder="Équipe BIAT Formation…" />
            </Field>
            <Field label="Mention de pied de page (facultatif)">
              <input className="input" value={form.footerText} onChange={(e) => setForm({ ...form, footerText: e.target.value })} />
            </Field>
          </div>
        </Card>

        <div className="stack" style={{ gap: 18 }}>
          <Card pad={false}>
            <CardHead
              title="Serveur d'envoi (SMTP)"
              icon={Mail}
              actions={
                smtp?.configured ? <Badge tone="success"><CircleCheck size={11} /> Configuré</Badge> : <Badge tone="warning"><CircleX size={11} /> Non configuré</Badge>
              }
            />
            <div className="card-body">
              <dl className="kv" style={{ gridTemplateColumns: "120px 1fr" }}>
                <dt>Hôte</dt><dd>{smtp?.host ?? "—"}</dd>
                <dt>Port</dt><dd>{smtp?.port ?? "—"}</dd>
                <dt>Chiffrement</dt><dd>{smtp?.secure ? "TLS direct (465)" : "STARTTLS / clair"}</dd>
                <dt>Authentification</dt><dd>{smtp?.authenticated ? "Oui (identifiants côté serveur)" : "Non"}</dd>
                <dt>Expéditeur</dt><dd>{smtp?.from ?? "—"}</dd>
              </dl>
              <div className="divider" />
              <Btn variant="secondary" icon={PlugZap} loading={testing} onClick={test} disabled={!smtp?.configured}>Tester la connexion</Btn>
              {testResult && (
                <div style={{ marginTop: 12 }}>
                  <Notice tone={testResult.ok ? "success" : "danger"}>{testResult.message}</Notice>
                </div>
              )}
              {!smtp?.configured && (
                <Notice tone="warning">
                  Renseignez <code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_SECURE</code>, <code>SMTP_USER</code>, <code>SMTP_PASSWORD</code> et <code>SMTP_FROM</code> dans le fichier <code>.env</code>, puis redémarrez le serveur.
                </Notice>
              )}
            </div>
          </Card>

          <Card pad={false}>
            <CardHead title="Moteur IA (génération de programme)" icon={Sparkles} />
            <div className="card-body">
              <p className="muted-text" style={{ marginTop: 0 }}>
                Optionnel. Sans configuration, les programmes sont assemblés à partir des documents sources. Pour activer la rédaction assistée, renseignez <code>AI_BASE_URL</code>, <code>AI_API_KEY</code> et <code>AI_MODEL</code> (API compatible OpenAI).
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
