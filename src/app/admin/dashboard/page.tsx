"use client";

import { useRouter } from "next/navigation";
import { useAdminContext } from "@/components/admin/admin-context";
import { AdminDashboardOverview } from "@/components/admin/admin-dashboard-overview";

const TAB_TO_ROUTE: Record<
  | "dashboard"
  | "journey"
  | "team"
  | "attendance"
  | "visits"
  | "orders"
  | "reports"
  | "distributors"
  | "settings",
  string
> = {
  dashboard: "/admin/dashboard",
  journey: "/admin/gps",
  team: "/admin/employees",
  attendance: "/admin/history",
  visits: "/admin/visits",
  orders: "/admin/orders",
  reports: "/admin/reports",
  distributors: "/admin/distributors",
  settings: "/admin/settings",
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const { demoState, reviewOrder } = useAdminContext();
  if (!demoState) return null;

  return (
    <AdminDashboardOverview
      demoState={demoState}
      onNavigate={(tab) => router.push(TAB_TO_ROUTE[tab])}
      onReviewOrder={reviewOrder}
    />
  );
}
