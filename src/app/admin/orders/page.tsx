"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdminContext } from "@/components/admin/admin-context";
import { AdminOrdersSection } from "@/components/admin/admin-sections";

function AdminOrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { demoState, reviewOrder, approveOrder } = useAdminContext();
  const [searchQuery, setSearchQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState<"ALL" | "Pending" | "Approved" | "Rejected">(
    "ALL",
  );
  const legacyOrderId = searchParams.get("order");

  useEffect(() => {
    if (legacyOrderId) {
      router.replace(`/admin/orders/detail?id=${encodeURIComponent(legacyOrderId)}`);
    }
  }, [legacyOrderId, router]);

  if (!demoState || legacyOrderId) return null;

  return (
    <AdminOrdersSection
      demoState={demoState}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      orderFilter={orderFilter}
      onOrderFilterChange={setOrderFilter}
      onReviewOrder={reviewOrder}
      onApproveOrder={approveOrder}
    />
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#53697D]">Loading orders...</div>}>
      <AdminOrdersContent />
    </Suspense>
  );
}
