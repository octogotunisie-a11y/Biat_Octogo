"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleCheck, FileUp, TriangleAlert, Upload, Users } from "lucide-react";
import { api, ApiError } from "@/shared/api-client";
import { IMPORT_FIELDS, SUPPORTED_UPLOAD_HINT } from "@/shared/format";
import { Badge, Btn, Card, CardHead, Notice, PageHeader, useToast, cx } from "@/components/ui";

type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
type ParseResult = {
  fileName: string;
  headers: string[];
  rows: string[][];
  totalRows: number;
  suggestedMapping: Record<ImportField, number>;
  warning: string | null;
};
type Validated = {
  line: number;
  status: "valide" | "invalide" | "doublon";
  errors: string[];
  data: Record<ImportField, string>;
  duplicateOf: { id: string; name: string } | null;
};
type Step = 1 | 2 | 3 | 4;

const STEP_LABELS = ["Fichier", "Correspondance des colonnes", "Vérification", "Import"];

export default function ParticipantImportPage() {
  const toast = useToast();
  const [step, setStep] = useState<Step>(1);
  const [busy, setBusy] = useState(false);
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [mapping, setMapping] = useState<Record<ImportField, number>>({} as Record<ImportField, number>);
  const [validated, setValidated] = useState<{ rows: Validated[]; summary: { total: number; valid: number; invalid: number; duplicates: number } } | null>(null);
  const [mappedRows, setMappedRows] = useState<Record<ImportField, string>[]>([]);
  const [duplicateAction, setDuplicateAction] = useState<"ignorer" | "mettre_a_jour">("ignorer");
  const [filter, setFilter] = useState<"tous" | "valide" | "invalide" | "doublon">("tous");
  const [result, setResult] = useState<{ created: number; updated: number; skipped: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await api.post<ParseResult>("/participants/import/parse", form);
      setParsed(res);
      setMapping(res.suggestedMapping);
      setStep(2);
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const buildRows = (): Record<ImportField, string>[] => {
    if (!parsed) return [];
    return parsed.rows.map((row) => {
      const out = {} as Record<ImportField, string>;
      for (const f of IMPORT_FIELDS) {
        const idx = mapping[f.key];
        out[f.key] = idx !== undefined && idx >= 0 ? (row[idx] ?? "").trim() : "";
      }
      return out;
    });
  };

  const validate = async () => {
    const missing = IMPORT_FIELDS.filter((f) => f.required && (mapping[f.key] ?? -1) < 0).map((f) => f.label);
    if (missing.length) {
      setError(`Associez une colonne aux champs obligatoires : ${missing.join(", ")}.`);
      return;
    }
    setError(null);
    setBusy(true);
    const rows = buildRows();
    try {
      const res = await api.post<{ rows: Validated[]; summary: { total: number; valid: number; invalid: number; duplicates: number } }>(
        "/participants/import/validate",
        { rows },
      );
      setMappedRows(rows);
      setValidated(res);
      setStep(3);
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    if (!validated) return;
    setBusy(true);
    try {
      const res = await api.post<{ created: number; updated: number; skipped: number }>("/participants/import/commit", {
        fileName: parsed?.fileName ?? "Import",
        duplicateAction,
        rows: mappedRows,
      });
      setResult(res);
      setStep(4);
      toast.success(`${res.created} participant(s) créé(s).`);
    } catch (e) {
      toast.error((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setStep(1);
    setParsed(null);
    setValidated(null);
    setResult(null);
    setMappedRows([]);
    setError(null);
  };

  const visibleRows = (validated?.rows ?? []).filter((r) => filter === "tous" || r.status === filter);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Participants"
        title="Importer une liste de participants"
        subtitle="Import Excel, CSV, Word ou PDF. Vous contrôlez la correspondance des colonnes, les lignes invalides et les doublons avant toute enregistrement."
        actions={
          <Link href="/participants" className="btn btn-secondary">
            <ArrowLeft size={16} /> Retour aux participants
          </Link>
        }
      />

      <div className="card card-pad" style={{ padding: "16px 22px" }}>
        <div className="row" style={{ gap: 0, flexWrap: "nowrap", overflowX: "auto" }}>
          {STEP_LABELS.map((label, i) => {
            const n = (i + 1) as Step;
            const done = step > n;
            const active = step === n;
            return (
              <div key={label} className="row" style={{ flex: 1, minWidth: 150, flexWrap: "nowrap" }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 10,
                    display: "grid",
                    placeItems: "center",
                    fontWeight: 700,
                    fontSize: 13,
                    color: done || active ? "#fff" : "var(--muted)",
                    background: done ? "var(--success)" : active ? "linear-gradient(180deg,#f0703f,#e85d25)" : "#eef2f7",
                    boxShadow: active ? "0 8px 16px -8px rgba(232,93,37,.7)" : "none",
                    flexShrink: 0,
                  }}
                >
                  {done ? <CircleCheck size={16} /> : n}
                </div>
                <span style={{ fontSize: 13, fontWeight: active ? 700 : 550, color: active ? "var(--navy)" : "var(--muted)", whiteSpace: "nowrap" }}>{label}</span>
                {i < STEP_LABELS.length - 1 && <div style={{ flex: 1, height: 2, background: done ? "var(--success)" : "var(--line)", margin: "0 12px", borderRadius: 2 }} />}
              </div>
            );
          })}
        </div>
      </div>

      {error && <Notice tone="danger">{error}</Notice>}

      {step === 1 && (
        <Card pad={false}>
          <CardHead title="Fichier source" icon={FileUp} subtitle={SUPPORTED_UPLOAD_HINT} />
          <div className="card-body">
            <div
              className={cx("drop", dragOver && "over")}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]);
              }}
              onClick={() => document.getElementById("import-file")?.click()}
              role="button"
              tabIndex={0}
            >
              <div className="drop-ico">
                <Upload size={26} strokeWidth={1.8} />
              </div>
              <div style={{ fontWeight: 650, color: "var(--navy)" }}>{busy ? "Lecture du fichier…" : "Glissez votre liste ici"}</div>
              <div className="small-muted" style={{ marginTop: 4 }}>ou cliquez pour choisir un fichier · 10 Mo maximum · 3 000 lignes maximum</div>
              <input
                id="import-file"
                type="file"
                hidden
                accept=".csv,.txt,.xlsx,.xls,.docx,.pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(f);
                  e.target.value = "";
                }}
              />
            </div>
            <Notice tone="info">
              La première ligne doit contenir les en-têtes de colonnes (ex. Prénom, Nom, Email, Entreprise). Les fichiers Word et PDF sont lus en texte : la structure est vérifiée à l'étape suivante.
            </Notice>
          </div>
        </Card>
      )}

      {step === 2 && parsed && (
        <>
          {parsed.warning && <Notice tone="warning" icon={TriangleAlert}>{parsed.warning}</Notice>}
          <Card pad={false}>
            <CardHead
              title={`Correspondance des colonnes — ${parsed.fileName}`}
              subtitle={`${parsed.totalRows} ligne(s) de données détectée(s). Les colonnes ont été associées automatiquement ; vérifiez-les.`}
              icon={Users}
            />
            <div className="card-body">
              <div className="form-grid">
                {IMPORT_FIELDS.map((f) => (
                  <div key={f.key} className="field">
                    <label>
                      {f.label}
                      {f.required && <span className="req"> *</span>}
                    </label>
                    <select
                      className="select"
                      value={mapping[f.key] ?? -1}
                      onChange={(e) => setMapping((m) => ({ ...m, [f.key]: Number(e.target.value) }))}
                    >
                      <option value={-1}>— Ne pas importer —</option>
                      {parsed.headers.map((h, i) => (
                        <option key={`${h}-${i}`} value={i}>
                          {h || `Colonne ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card pad={false}>
            <CardHead title="Aperçu (5 premières lignes)" />
            <div className="table-wrap" style={{ borderTop: "1px solid var(--line-2)" }}>
              <table className="tbl">
                <thead>
                  <tr>
                    {IMPORT_FIELDS.map((f) => (
                      <th key={f.key}>{f.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {buildRows().slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      {IMPORT_FIELDS.map((f) => (
                        <td key={f.key} style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {r[f.key] || <span className="small-muted">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="row-between">
            <Btn variant="secondary" icon={ArrowLeft} onClick={reset}>Changer de fichier</Btn>
            <Btn variant="primary" icon={ArrowRight} loading={busy} onClick={validate}>Vérifier les données</Btn>
          </div>
        </>
      )}

      {step === 3 && validated && (
        <>
          <div className="grid grid-kpi">
            <Card hover><div className="kpi-label" style={{ marginTop: 0 }}>Lignes analysées</div><div className="kpi-value">{validated.summary.total}</div></Card>
            <Card hover><div className="kpi-label" style={{ marginTop: 0 }}>Prêtes à importer</div><div className="kpi-value" style={{ color: "var(--success)" }}>{validated.summary.valid}</div></Card>
            <Card hover><div className="kpi-label" style={{ marginTop: 0 }}>Lignes invalides</div><div className="kpi-value" style={{ color: "var(--danger)" }}>{validated.summary.invalid}</div></Card>
            <Card hover><div className="kpi-label" style={{ marginTop: 0 }}>Doublons détectés</div><div className="kpi-value" style={{ color: "var(--warning)" }}>{validated.summary.duplicates}</div></Card>
          </div>

          <Card pad={false}>
            <CardHead
              title="Vérification ligne par ligne"
              actions={
                <div className="seg">
                  {(["tous", "valide", "invalide", "doublon"] as const).map((f) => (
                    <button key={f} className={cx(filter === f && "active")} onClick={() => setFilter(f)}>
                      {f === "tous" ? "Toutes" : f === "valide" ? "Valides" : f === "invalide" ? "Invalides" : "Doublons"}
                    </button>
                  ))}
                </div>
              }
            />
            <div className="table-wrap" style={{ maxHeight: 420, overflow: "auto" }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Ligne</th>
                    <th>Statut</th>
                    <th>Participant</th>
                    <th>Email</th>
                    <th>Entreprise</th>
                    <th>Détail</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r) => (
                    <tr key={r.line}>
                      <td className="mono">{r.line}</td>
                      <td>
                        {r.status === "valide" && <Badge tone="success">Valide</Badge>}
                        {r.status === "invalide" && <Badge tone="danger">Invalide</Badge>}
                        {r.status === "doublon" && <Badge tone="warning">Doublon</Badge>}
                      </td>
                      <td className="strong">{`${r.data.firstName} ${r.data.lastName}`.trim() || "—"}</td>
                      <td>{r.data.email || <span className="small-muted">—</span>}</td>
                      <td>{r.data.company || <span className="small-muted">—</span>}</td>
                      <td className="small-muted" style={{ maxWidth: 320 }}>
                        {r.errors.length > 0 && <span style={{ color: "var(--danger)" }}>{r.errors.join(" ")}</span>}
                        {r.duplicateOf && <span>Fiche existante : {r.duplicateOf.name}</span>}
                        {r.status === "valide" && "Sera créée."}
                      </td>
                    </tr>
                  ))}
                  {visibleRows.length === 0 && (
                    <tr><td colSpan={6} className="small-muted" style={{ textAlign: "center", padding: 22 }}>Aucune ligne dans cette catégorie.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <div className="row-between" style={{ gap: 16 }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div className="section-title" style={{ fontSize: 14 }}>Que faire des doublons ?</div>
                <p className="small-muted" style={{ margin: "4px 0 0" }}>
                  Un doublon est un participant dont l'email existe déjà. Aucune fiche n'est créée en double.
                </p>
              </div>
              <div className="seg">
                <button className={cx(duplicateAction === "ignorer" && "active")} onClick={() => setDuplicateAction("ignorer")}>Ignorer</button>
                <button className={cx(duplicateAction === "mettre_a_jour" && "active")} onClick={() => setDuplicateAction("mettre_a_jour")}>Mettre à jour</button>
              </div>
            </div>
            <div className="divider" />
            <div className="row-between">
              <Btn variant="secondary" icon={ArrowLeft} onClick={() => setStep(2)}>Modifier la correspondance</Btn>
              <Btn variant="primary" icon={Users} loading={busy} disabled={validated.summary.valid + (duplicateAction === "mettre_a_jour" ? validated.summary.duplicates : 0) === 0} onClick={commit}>
                Confirmer l'import de {validated.summary.valid + (duplicateAction === "mettre_a_jour" ? validated.summary.duplicates : 0)} ligne(s)
              </Btn>
            </div>
          </Card>
        </>
      )}

      {step === 4 && result && (
        <Card>
          <div className="empty">
            <div className="empty-ico" style={{ color: "var(--success)" }}>
              <CircleCheck size={30} />
            </div>
            <h3>Import terminé</h3>
            <p>
              {result.created} participant(s) créé(s), {result.updated} mis à jour, {result.skipped} ligne(s) ignorée(s). Un journal de l'import est disponible dans l'historique des activités.
            </p>
            <div className="empty-action">
              <Link href="/participants" className="btn btn-primary">Voir les participants</Link>
              <Btn variant="secondary" onClick={reset}>Importer une autre liste</Btn>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
