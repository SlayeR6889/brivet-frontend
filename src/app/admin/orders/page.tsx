"use client";

import { useState } from "react";
import { useAdminContext } from "@/components/admin/admin-context";
import { AdminOrdersSection } from "@/components/admin/admin-sections";

export default function AdminOrdersPage() {
  const { demoState, reviewOrder } = useAdminContext();
  const [searchQuery, setSearchQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState<"ALL" | "Pending" | "Approved" | "Rejected">(
    "ALL",
  );
  if (!demoState) return null;

  return (
    <AdminOrdersSection
      demoState={demoState}
      searchQuery={searchQuery}
      onSearchQueryChange={setSearchQuery}
      orderFilter={orderFilter}
      onOrderFilterChange={setOrderFilter}
      onReviewOrder={reviewOrder}
    />
  );
}
