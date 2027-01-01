"use client";

import { useAdminContext } from "@/components/admin/admin-context";
import { AdminReportsSection } from "@/components/admin/admin-sections";

export default function AdminReportsPage() {
  const { demoState, downloadReport } = useAdminContext();
  if (!demoState) return null;
  return <AdminReportsSection demoState={demoState} onDownload={downloadReport} />;
}
