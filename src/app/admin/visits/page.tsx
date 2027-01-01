"use client";

import { useAdminContext } from "@/components/admin/admin-context";
import { AdminVisitsSection } from "@/components/admin/admin-sections";

export default function AdminVisitsPage() {
  const { demoState } = useAdminContext();
  if (!demoState) return null;
  return <AdminVisitsSection demoState={demoState} />;
}
