"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { api } from "@/shared/api-client";
import { useApi } from "@/shared/use-api";
import { fmtDateTime } from "@/shared/format";
import { Btn, Card, Empty, Loading, Notice, PageHeader, Segmented, useToast } from "@/components/ui";

type Notif = { id: string; type: string; title: string; message: string | null; link: string | null; read: boolean; createdAt: string };

export default function NotificationsPage() {
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const { data, error, loading, reload } = useApi<{ notifications: Notif[]; unreadCount: number }>(`/notifications${filter === "unread" ? "?unread=1" : ""}`);

  const readAll = async () => {
    await api.post("/notifications/read-all");
    toast.success("Toutes les notifications sont lues.");
    reload();
  };

  const open = async (n: Notif) => {
    if (!n.read) await api.post(`/notifications/${n.id}/read`).catch(() => undefined);
    if (n.link) router.push(n.link);
    else reload();
  };

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHeader
        eyebrow="Administration"
        title="Notifications"
        subtitle="Événements importants : nouvelle formation, formation à venir, import documentaire, programme généré, email envoyé ou en échec, participants ajoutés."
        actions={
          <>
            <Segmented<"all" | "unread">
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "Toutes" },
                { value: "unread", label: "Non lues", count: data?.unreadCount ?? 0 },
              ]}
            />
            <Btn variant="secondary" icon={CheckCheck} onClick={readAll} disabled={(data?.unreadCount ?? 0) === 0}>Tout marquer comme lu</Btn>
          </>
        }
      />
      <Card pad={false}>
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <div style={{ padding: 16 }}><Notice tone="danger">{error}</Notice></div>
        ) : (data?.notifications ?? []).length === 0 ? (
          <div style={{ padding: 16 }}><Empty icon={Bell} title="Aucune notification" text="Vous serez averti ici des événements importants." /></div>
        ) : (
          <div style={{ padding: "6px 8px" }}>
            {(data?.notifications ?? []).map((n) => (
              <button key={n.id} onClick={() => open(n)} className="dropdown-item notif-item" style={{ padding: "14px 14px", borderRadius: 14, margin: "4px 0", background: n.read ? undefined : "#f5f8ff" }}>
                <span className="di-ico" style={{ background: n.read ? undefined : "#fff1e8", color: n.read ? undefined : "#e85d25" }}>
                  <Bell size={15} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: "block", color: "var(--ink)", fontSize: 14 }}>
                    {n.title} {!n.read && <span className="badge badge-warning" style={{ marginLeft: 6 }}>Nouveau</span>}
                  </b>
                  {n.message && <small>{n.message}</small>}
                  <small>{fmtDateTime(n.createdAt)}</small>
                </span>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
