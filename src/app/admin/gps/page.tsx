"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAdminContext } from "@/components/admin/admin-context";
import { AdminJourneyView } from "@/components/admin-journey-view";

function GpsContent() {
  const searchParams = useSearchParams();
  const { demoState, reload } = useAdminContext();
  if (!demoState) return null;

  const employeeId = searchParams.get("employee");
  return (
    <AdminJourneyView demoState={demoState} onRefresh={reload} initialEmployeeId={employeeId} />
  );
}

export default function AdminGpsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#53697D]">Loading GPS tracking...</div>}>
      <GpsContent />
    </Suspense>
  );
}
