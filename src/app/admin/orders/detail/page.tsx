"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAdminContext } from "@/components/admin/admin-context";
import { AdminOrderDetailSection } from "@/components/admin/admin-sections";
import { AdminPageSkeleton } from "@/components/ui/loader";

function OrderDetailContent() {
  const searchParams = useSearchParams();
  const { demoState, reviewOrder, approveOrder } = useAdminContext();
  if (!demoState) return null;

  const orderId = searchParams.get("id") ?? "";
  return (
    <AdminOrderDetailSection
      demoState={demoState}
      orderId={orderId}
      onReviewOrder={reviewOrder}
      onApproveOrder={approveOrder}
    />
  );
}

export default function AdminOrderDetailPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <OrderDetailContent />
    </Suspense>
  );
}
