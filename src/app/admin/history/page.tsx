"use client";

import { useAdminContext } from "@/components/admin/admin-context";
import { AdminAttendanceSection } from "@/components/admin/admin-sections";

export default function AdminHistoryPage() {
  const { demoState } = useAdminContext();
  if (!demoState) return null;
  return <AdminAttendanceSection demoState={demoState} />;
}
