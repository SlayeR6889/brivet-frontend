"use client";

import { useRouter } from "next/navigation";
import { useAdminContext } from "@/components/admin/admin-context";
import { AdminDistributorsSection } from "@/components/admin/admin-sections";

export default function AdminDistributorsPage() {
  const router = useRouter();
  const { demoState, addDistributor, toggleDistributorWhatsapp } = useAdminContext();
  if (!demoState) return null;

  return (
    <AdminDistributorsSection
      demoState={demoState}
      onAddDistributor={addDistributor}
      onToggleWhatsappStatus={toggleDistributorWhatsapp}
      onOpenOrders={() => router.push("/admin/orders")}
    />
  );
}
