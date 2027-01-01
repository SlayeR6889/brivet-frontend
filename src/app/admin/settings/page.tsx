"use client";

import { useAdminContext } from "@/components/admin/admin-context";
import { AdminSettingsSection } from "@/components/admin/admin-sections";

export default function AdminSettingsPage() {
  const { demoState } = useAdminContext();
  if (!demoState) return null;
  return <AdminSettingsSection demoState={demoState} />;
}
