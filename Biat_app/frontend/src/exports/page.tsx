"use client";

import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { csvExportUrl } from "@/shared/api-client";
import { Card, PageHeader, Notice } from "@/components/ui";

const EXPORTS = [
  { entity: "participants", title: "Participants", desc: "Fiches complètes : coordonnées, entreprise, fonction, origine (import ou saisie)." },
  { entity: "trainings", title: "Formations", desc: "Intitulé, domaine, statut, entreprise, formateur, lieu et programme associé." },
  { entity: "sessions", title: "Sessions (planning)", desc: "Dates, horaires, lieu, formateur et statut de chaque session planifiée." },
  { entity: "programs", title: "Programmes", desc: "Titres, domaines, durées, statuts, auteurs et versions." },
  { entity: "emails", title: "Emails", desc: "Objets, statuts d'envoi et erreurs éventuelles." },
  { entity: "documents", title: "Bibliothèque documentaire", desc: "Inventaire des documents, catégories, tailles et statut de lecture." },
  { entity: "activities", title: "Journal d'activité", desc: "Historique des actions administrateur (import, modification, envoi…)." },
];

export default function ExportsPage() {
  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Documents et rapports"
        title="Exports"
        subtitle="Fichiers CSV encodés en UTF-8 avec séparateur point-virgule, ouvrables directement dans Excel. Les programmes se téléchargent en PDF ou Word depuis leur fiche."
      />
      <Notice tone="info">Les exports contiennent des données personnelles : conservez-les conformément à la politique de confidentialité BIAT.</Notice>
      <div className="grid grid-kpi" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
        {EXPORTS.map((e) => (
          <Card key={e.entity} hover>
            <div className="row-between" style={{ alignItems: "flex-start" }}>
              <div className="kpi-icon" style={{ width: 42, height: 42 }}>
                <FileSpreadsheet size={19} />
              </div>
            </div>
            <div className="section-title" style={{ marginTop: 14 }}>{e.title}</div>
            <p className="small-muted" style={{ margin: "6px 0 16px", minHeight: 36, lineHeight: 1.5 }}>{e.desc}</p>
            <a className="btn btn-primary btn-sm" href={csvExportUrl(e.entity)} style={{ width: "fit-content" }}>
              <Download size={14} /> Exporter en CSV
            </a>
          </Card>
        ))}
        <Card hover>
          <div className="kpi-icon kpi-icon-accent" style={{ width: 42, height: 42 }}>
            <FileText size={19} />
          </div>
          <div className="section-title" style={{ marginTop: 14 }}>Programmes de formation</div>
          <p className="small-muted" style={{ margin: "6px 0 16px", minHeight: 36, lineHeight: 1.5 }}>Exports PDF et Word disponibles depuis la fiche de chaque programme (Mes programmes).</p>
          <a className="btn btn-secondary btn-sm" href="/programs" style={{ width: "fit-content" }}>Ouvrir mes programmes</a>
        </Card>
      </div>
    </div>
  );
}
