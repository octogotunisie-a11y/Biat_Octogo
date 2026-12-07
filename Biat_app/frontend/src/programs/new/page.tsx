"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, FileText, Library, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { DOMAINS, EXTRACTION_META } from "@/shared/format";
import { Badge, Btn, Card, CardHead, Field, Notice, PageHeader, useToast, fileKind } from "@/components/ui";
import { DocumentPicker, type PickedDoc } from "@/components/document-picker";

type TrainingOption = { id: string; title: string };

export default function NewProgramPage() {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({
    title: "",
    domain: "",
    durationHours: "",
    objectives: "",
    targetAudience: "",
    prerequisites: "",
    trainingId: "",
  });
  const [sources, setSources] = useState<PickedDoc[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const trainings = useApi<{ trainings: TrainingOption[] }>("/trainings");

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const unreadable = sources.filter((s) => s.extractionStatus !== "extrait");

  const submit = async () => {
    const nextErrors: Record<string, string> = {};
    if (form.title.trim().length < 3) nextErrors.title = "L'intitulé doit contenir au moins 3 caractères.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      const res = await api.post<{ program: { id: string }; mode: string; warnings: string[] }>("/programs/generate", {
        title: form.title.trim(),
        domain: form.domain || null,
        durationHours: form.durationHours ? Number(form.durationHours) : null,
        objectives: form.objectives || null,
        targetAudience: form.targetAudience || null,
        prerequisites: form.prerequisites || null,
        documentIds: sources.map((s) => s.id),
        useAi,
        trainingId: form.trainingId || null,
      });
      toast.success(res.mode === "ia" ? "Programme généré par le moteur IA. Relisez-le avant validation." : "Programme assemblé à partir de vos sources.");
      (res.warnings ?? []).forEach((w) => toast.warning(w));
      router.push(`/programs/${res.program.id}`);
    } catch (e) {
      const err = e as ApiError;
      toast.error(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`
        .gen-layout { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.75fr); gap: 18px; align-items: start; }
        @media (max-width: 1100px) { .gen-layout { grid-template-columns: 1fr; } }
      `}</style>
      <PageHeader
        eyebrow="Gestion pédagogique"
        title="Génération de programme"
        subtitle="Renseignez les informations pédagogiques et sélectionnez les documents sources de la bibliothèque. Le programme est assemblé à partir de leur contenu réel, puis vous le relisez et le modifiez avant validation."
        actions={<Btn variant="secondary" icon={BookOpen} onClick={() => router.push("/programs")}>Mes programmes</Btn>}
      />

      <div className="gen-layout">
        <Card pad={false}>
          <CardHead title="Informations pédagogiques" icon={Sparkles} subtitle="Seul l'intitulé est obligatoire." />
          <div className="card-body">
            <Field label="Intitulé de la formation" required error={errors.title}>
              <input className="input" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Ex. Leadership et conduite du changement" />
            </Field>
            <div className="form-grid">
              <Field label="Domaine">
                <select className="select" value={form.domain} onChange={(e) => set("domain", e.target.value)}>
                  <option value="">— Choisir —</option>
                  {DOMAINS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </Field>
              <Field label="Durée (heures)">
                <input className="input" type="number" min={0} value={form.durationHours} onChange={(e) => set("durationHours", e.target.value)} />
              </Field>
              <Field label="Formation associée" hint="Facultatif — le programme sera lié à cette formation.">
                <select className="select" value={form.trainingId} onChange={(e) => set("trainingId", e.target.value)}>
                  <option value="">Aucune</option>
                  {(trainings.data?.trainings ?? []).map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </Field>
              <Field label="Public visé">
                <input className="input" value={form.targetAudience} onChange={(e) => set("targetAudience", e.target.value)} placeholder="Managers de proximité, chargés de clientèle…" />
              </Field>
            </div>
            <Field label="Objectifs pédagogiques" hint="Un objectif par ligne.">
              <textarea className="textarea" rows={4} value={form.objectives} onChange={(e) => set("objectives", e.target.value)} />
            </Field>
            <Field label="Prérequis">
              <textarea className="textarea" rows={2} value={form.prerequisites} onChange={(e) => set("prerequisites", e.target.value)} />
            </Field>
          </div>
        </Card>

        <div className="stack" style={{ gap: 18 }}>
          <Card pad={false}>
            <CardHead
              title="Documents sources"
              icon={Library}
              actions={
                <Btn variant="secondary" small icon={Library} onClick={() => setPickerOpen(true)}>
                  Sélectionner
                </Btn>
              }
            />
            <div className="card-body">
              {sources.length === 0 ? (
                <div className="drop" style={{ padding: 22 }} onClick={() => setPickerOpen(true)} role="button" tabIndex={0}>
                  <div style={{ fontWeight: 650, color: "var(--navy)" }}>Aucun document sélectionné</div>
                  <div className="small-muted" style={{ marginTop: 4 }}>
                    Choisissez dans la bibliothèque ou importez un nouveau fichier. Plusieurs sources sont possibles.
                  </div>
                </div>
              ) : (
                <div className="stack" style={{ gap: 8 }}>
                  {sources.map((s) => {
                    const k = fileKind(s.extension);
                    const ok = s.extractionStatus === "extrait";
                    return (
                      <div key={s.id} className="file-row" style={{ padding: "10px 12px" }}>
                        <div className={`file-ico ${k.cls}`} style={{ width: 36, height: 36 }}>{k.label}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</div>
                          <div className="small-muted">
                            {ok ? (
                              <span style={{ color: "var(--success)" }}>Contenu utilisé pour la génération</span>
                            ) : (
                              <span style={{ color: "var(--warning)" }}>{EXTRACTION_META[s.extractionStatus]?.label ?? "Non lisible"} — associé, contenu non utilisé</span>
                            )}
                          </div>
                        </div>
                        <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label="Retirer" onClick={() => setSources((list) => list.filter((x) => x.id !== s.id))}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {unreadable.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <Notice tone="warning" icon={TriangleAlert}>
                    {unreadable.length} document(s) ne peuvent pas être lus. Ils restent associés au programme mais leur contenu ne sera pas utilisé : ajoutez une version PDF, Word ou PowerPoint.
                  </Notice>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <label className="check" style={{ alignItems: "flex-start" }}>
              <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} style={{ marginTop: 3 }} />
              <span>
                <strong style={{ color: "var(--ink)" }}>Utiliser le moteur IA</strong>
                <span className="small-muted" style={{ display: "block", marginTop: 3 }}>
                  Rédaction assistée à partir des sources. Nécessite AI_BASE_URL, AI_API_KEY et AI_MODEL dans le fichier .env. Sans configuration, l'assemblage est utilisé.
                </span>
              </span>
            </label>
          </Card>

          <Btn variant="primary" icon={Sparkles} loading={submitting} onClick={submit} style={{ height: 48, fontSize: 14.5 }}>
            Générer le programme
          </Btn>
          <p className="small-muted" style={{ textAlign: "center", margin: 0 }}>
            Le programme est créé en brouillon. Vous pourrez le modifier, le valider puis préparer l'email d'envoi.
          </p>
        </div>
      </div>

      <DocumentPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        initial={sources}
        onConfirm={setSources}
      />
    </div>
  );
}
