"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, GraduationCap, Save } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { TRAINING_STATUS_META, TRAINING_STATUS_VALUES } from "@/shared/format";
import { Btn, Card, CardHead, Field, Notice, PageHeader, useToast } from "@/components/ui";
import { ConflictList, type ConflictItem } from "@/components/conflicts";
import { EMPTY_TRAINING, TrainingFormBody, ensureCompany, trainingPayload, type TrainingValues } from "@/components/training-form";
import { useApi } from "@/shared/use-api";

export default function NewTrainingPage() {
  const router = useRouter();
  const toast = useToast();
  const trainers = useApi<{ trainers: { id: string; firstName: string; lastName: string }[] }>("/trainers");
  const [values, setValues] = useState<TrainingValues>({ ...EMPTY_TRAINING, expectedParticipants: "10" });
  const [session, setSession] = useState({ date: "", startTime: "09:00", endTime: "17:00", location: "", trainerId: "", status: "planifiee" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [needsForce, setNeedsForce] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (force = false) => {
    const errs: Record<string, string> = {};
    if (values.title.trim().length < 3) errs.title = "L'intitulé doit contenir au moins 3 caractères.";
    if (session.date && session.endTime <= session.startTime) errs.session = "L'heure de fin doit être postérieure à l'heure de début.";
    setErrors(errs);
    setError(null);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      const companyId = await ensureCompany(values.companyName);
      const body = {
        ...trainingPayload(values),
        companyId,
        session: session.date
          ? {
              date: session.date,
              startTime: session.startTime,
              endTime: session.endTime,
              location: session.location || null,
              trainerId: session.trainerId || null,
              status: session.status,
            }
          : undefined,
        force,
      };
      const res = await api.post<{ training: { id: string } }>("/trainings", body);
      toast.success("Formation créée.");
      router.push(`/trainings/${res.training.id}`);
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409) {
        setConflicts(((err.details as { conflicts?: ConflictItem[] })?.conflicts) ?? []);
        setNeedsForce(true);
      } else {
        setError(err.message);
      }
      setSaving(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <style>{`.nt-layout { display: grid; grid-template-columns: minmax(0,1.3fr) minmax(0,0.9fr); gap: 18px; align-items: start; } @media (max-width: 1000px) { .nt-layout { grid-template-columns: 1fr; } }`}</style>
      <PageHeader
        eyebrow="Gestion des formations"
        title="Créer une formation"
        subtitle="Renseignez l'intitulé, le programme et la première session. Les conflits de formateur, de lieu ou de participant sont contrôlés avant enregistrement."
        actions={<Btn variant="secondary" onClick={() => router.push("/trainings")}>Annuler</Btn>}
      />

      {error && <Notice tone="danger">{error}</Notice>}

      <div className="nt-layout">
        <Card pad={false}>
          <CardHead title="Informations de la formation" icon={GraduationCap} />
          <div className="card-body">
            <TrainingFormBody values={values} onChange={setValues} errors={errors} />
          </div>
        </Card>

        <div className="stack" style={{ gap: 18 }}>
          <Card pad={false}>
            <CardHead title="Première session" icon={CalendarPlus} subtitle="Facultatif : vous pourrez ajouter d'autres sessions depuis la fiche formation." />
            <div className="card-body">
              <div className="form-grid">
                <Field label="Date de début">
                  <input type="date" className="input" value={session.date} onChange={(e) => { setNeedsForce(false); setSession({ ...session, date: e.target.value }); }} />
                </Field>
                <Field label="Statut de la session">
                  <select className="select" value={session.status} onChange={(e) => setSession({ ...session, status: e.target.value })}>
                    {TRAINING_STATUS_VALUES.map((s) => <option key={s} value={s}>{TRAINING_STATUS_META[s].label}</option>)}
                  </select>
                </Field>
                <Field label="Heure de début">
                  <input type="time" className="input" value={session.startTime} onChange={(e) => setSession({ ...session, startTime: e.target.value })} />
                </Field>
                <Field label="Heure de fin">
                  <input type="time" className="input" value={session.endTime} onChange={(e) => setSession({ ...session, endTime: e.target.value })} />
                </Field>
                <Field label="Formateur">
                  <select className="select" value={session.trainerId} onChange={(e) => setSession({ ...session, trainerId: e.target.value })}>
                    <option value="">Non affecté</option>
                    {(trainers.data?.trainers ?? []).map((t) => <option key={t.id} value={t.id}>{t.firstName} {t.lastName}</option>)}
                  </select>
                </Field>
                <Field label="Lieu" hint="Par défaut : lieu de la formation.">
                  <input className="input" value={session.location} onChange={(e) => setSession({ ...session, location: e.target.value })} />
                </Field>
              </div>
              {errors.session && <Notice tone="danger">{errors.session}</Notice>}
              <ConflictList conflicts={conflicts} />
              {needsForce && <Notice tone="info">Vous pouvez enregistrer malgré ces conflits.</Notice>}
            </div>
          </Card>

          <Btn
            variant={needsForce ? "danger" : "primary"}
            icon={Save}
            loading={saving}
            onClick={() => submit(needsForce)}
            style={{ height: 48, fontSize: 14.5 }}
          >
            {needsForce ? "Créer malgré les conflits" : "Créer la formation"}
          </Btn>
        </div>
      </div>
    </div>
  );
}
