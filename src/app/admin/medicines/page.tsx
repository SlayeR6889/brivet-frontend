"use client";

import { useAdminContext } from "@/components/admin/admin-context";
import { AdminMedicinesSection } from "@/components/admin/admin-sections";

export default function AdminMedicinesPage() {
  const { demoState, addProduct, editProduct } = useAdminContext();
  if (!demoState) return null;

  return (
    <AdminMedicinesSection
      demoState={demoState}
      onAddProduct={addProduct}
      onEditProduct={editProduct}
    />
  );
}
