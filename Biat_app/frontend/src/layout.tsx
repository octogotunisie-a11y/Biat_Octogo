import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/server/auth";
import { AdminShell } from "@/components/shell";

export const dynamic = "force-dynamic";

// Garde côté serveur : aucune page d'administration n'est rendue sans session valide.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <AdminShell user={{ name: user.name, email: user.email, role: user.role }}>{children}</AdminShell>;
}
