import React from "react";
import { requireServerAdmin } from "@/lib/auth/guards";
import { AdminShell } from "@/components/admin/AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireServerAdmin();
  return <AdminShell user={user}>{children}</AdminShell>;
}
