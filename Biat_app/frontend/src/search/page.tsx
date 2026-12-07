"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, FileText, GraduationCap, Mail, Search, Users } from "lucide-react";
import { useApi } from "@/shared/use-api";
import { EMAIL_STATUS_META, PROGRAM_STATUS_META, TRAINING_STATUS_META, CATEGORY_LABELS } from "@/shared/format";
import { Card, Empty, Loading, PageHeader, SearchBox, StatusBadge, useDebounced } from "@/components/ui";

type Results = {
  participants: { id: string; firstName: string; lastName: string; email: string | null; companyName: string | null }[];
  trainings: { id: string; title: string; status: string; domain: string | null }[];
  programs: { id: string; title: string; status: string }[];
  documents: { id: string; name: string; originalName: string; category: string }[];
  emails: { id: string; subject: string; status: string }[];
  total: number;
};

export default function SearchPage() {
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 300);

  useEffect(() => {
    setQ(new URLSearchParams(window.location.search).get("q") ?? "");
  }, []);

  const { data, loading } = useApi<Results>(dq.trim().length >= 2 ? `/search?q=${encodeURIComponent(dq.trim())}` : null);
  const hasQuery = dq.trim().length >= 2;

  const Section = ({ icon: Icon, title, count, children }: { icon: typeof Users; title: string; count: number; children: React.ReactNode }) => (
    <Card pad={false}>
      <div className="card-head">
        <h3 className="section-title"><Icon size={17} color="#1b3a6b" /> {title}</h3>
        <span className="badge badge-neutral">{count}</span>
      </div>
      <div style={{ padding: "6px 14px 14px" }}>{count === 0 ? <p className="small-muted" style={{ margin: "8px 6px" }}>Aucun résultat.</p> : children}</div>
    </Card>
  );

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader eyebrow="Recherche" title="Recherche globale" subtitle="Participants, formations, programmes, documents et emails, classés par catégorie." />
      <div style={{ maxWidth: 640 }}>
        <SearchBox value={q} onChange={setQ} placeholder="Nom, email, intitulé, entreprise, objet d'email…" />
      </div>

      {!hasQuery && <Empty icon={Search} title="Recherchez dans tout l'espace" text="Saisissez au moins deux caractères." />}
      {hasQuery && loading && !data && <Loading label="Recherche en cours…" />}

      {hasQuery && data && (
        <>
          <div className="small-muted">{data.total} résultat(s) pour « {dq} »</div>
          <div className="grid grid-eq">
            <Section icon={Users} title="Participants" count={data.participants.length}>
              {data.participants.map((p) => (
                <Link key={p.id} href={`/participants/${p.id}`} className="list-item">
                  <div className="li-main"><div className="li-title">{p.firstName} {p.lastName}</div><div className="li-sub">{p.email ?? "Sans email"}{p.companyName ? ` · ${p.companyName}` : ""}</div></div>
                </Link>
              ))}
            </Section>
            <Section icon={GraduationCap} title="Formations" count={data.trainings.length}>
              {data.trainings.map((t) => (
                <Link key={t.id} href={`/trainings/${t.id}`} className="list-item">
                  <div className="li-main"><div className="li-title">{t.title}</div><div className="li-sub">{t.domain ?? "Domaine non renseigné"}</div></div>
                  <StatusBadge map={TRAINING_STATUS_META} value={t.status} />
                </Link>
              ))}
            </Section>
            <Section icon={BookOpen} title="Programmes" count={data.programs.length}>
              {data.programs.map((p) => (
                <Link key={p.id} href={`/programs/${p.id}`} className="list-item">
                  <div className="li-main"><div className="li-title">{p.title}</div></div>
                  <StatusBadge map={PROGRAM_STATUS_META} value={p.status} />
                </Link>
              ))}
            </Section>
            <Section icon={FileText} title="Documents" count={data.documents.length}>
              {data.documents.map((d) => (
                <Link key={d.id} href="/documents" className="list-item">
                  <div className="li-main"><div className="li-title">{d.name}</div><div className="li-sub">{CATEGORY_LABELS[d.category] ?? d.category} · {d.originalName}</div></div>
                </Link>
              ))}
            </Section>
            <Section icon={Mail} title="Emails" count={data.emails.length}>
              {data.emails.map((e) => (
                <Link key={e.id} href={`/emails/${e.id}`} className="list-item">
                  <div className="li-main"><div className="li-title">{e.subject}</div></div>
                  <StatusBadge map={EMAIL_STATUS_META} value={e.status} />
                </Link>
              ))}
            </Section>
          </div>
        </>
      )}
    </div>
  );
}
