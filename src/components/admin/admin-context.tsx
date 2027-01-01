"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getStoredSession, logoutSession, type AuthSession } from "@/lib/auth";
import {
  approveOrder as approveOrderApi,
  createProduct as createProductApi,
  downloadReportCsv,
  fetchDemoBootstrap,
  patchDistributorWhatsappStatus,
  patchOrderStatus,
  patchTeamMemberDistributors,
  patchTeamMemberRole,
  patchTeamMemberStatus,
  postDistributor,
  postTeamMember,
  updateProduct as updateProductApi,
  type ApproveOrderResult,
  type DemoState,
} from "@/lib/demo-api";

export interface TeamMemberPayload {
  name: string;
  email: string;
  role: "employee" | "admin" | "manager";
  territoryLabel: string;
  employeeCode?: string;
  phone?: string;
  assignedDistributor?: string;
  assignedDistributors?: string[];
  password?: string;
}

export interface DistributorPayload {
  name: string;
  code?: string;
  contactName?: string;
  coverage: string;
  phone: string;
  whatsappStatus: "Verified" | "Pending";
}

export interface ProductPayload {
  name: string;
  sku?: string;
  unit: string;
  unitPrice: number;
  strength?: string;
  category?: string;
  isActive?: boolean;
}

interface AdminContextValue {
  session: AuthSession | null;
  demoState: DemoState | null;
  loading: boolean;
  error: string | null;
  toast: { kind: "ok" | "warn" | "err"; text: string } | null;
  showToast: (text: string, kind?: "ok" | "warn" | "err") => void;
  reload: () => Promise<void>;
  reviewOrder: (orderId: string, status: "Approved" | "Rejected") => Promise<void>;
  approveOrder: (
    orderId: string,
  ) => Promise<{ ok: true; data: ApproveOrderResult } | { ok: false; message: string }>;
  addTeamMember: (
    payload: TeamMemberPayload,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  toggleUserStatus: (userId: string, current: "Active" | "Inactive") => Promise<void>;
  changeUserRole: (userId: string, role: "employee" | "admin" | "manager") => Promise<void>;
  updateUserDistributors: (
    userId: string,
    assignedDistributors: string[],
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  addDistributor: (
    payload: DistributorPayload,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  toggleDistributorWhatsapp: (
    distributorId: string,
    current: "Verified" | "Pending",
  ) => Promise<void>;
  addProduct: (payload: ProductPayload) => Promise<{ ok: true } | { ok: false; message: string }>;
  editProduct: (
    productId: string,
    payload: Partial<ProductPayload>,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  downloadReport: (type: "attendance" | "visits" | "orders" | "locations") => void;
  logout: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [demoState, setDemoState] = useState<DemoState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);

  const showToast = useCallback((text: string, kind: "ok" | "warn" | "err" = "ok") => {
    setToast({ text, kind });
    setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, 3500);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchDemoBootstrap();
    if (res.ok) {
      setDemoState(res.data);
    } else if (res.unauthorized) {
      setSession(null);
      setDemoState(null);
      router.replace("/");
    } else {
      setError(res.message);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    const stored = getStoredSession();
    if (!stored) {
      router.replace("/");
      return;
    }
    if (stored.user.role !== "admin") {
      router.replace("/employee");
      return;
    }
    setSession(stored);
    void reload();
  }, [reload, router]);

  const reviewOrder = useCallback(
    async (orderId: string, status: "Approved" | "Rejected") => {
      const res = await patchOrderStatus(orderId, status);
      if (!res.ok) {
        showToast(res.message, "err");
        return;
      }
      await reload();
      showToast(`${res.data.orderNumber} marked ${status}.`, "ok");
    },
    [reload, showToast],
  );

  const approveOrder = useCallback(
    async (
      orderId: string,
    ): Promise<{ ok: true; data: ApproveOrderResult } | { ok: false; message: string }> => {
      const res = await approveOrderApi(orderId);
      if (!res.ok) {
        showToast(res.message, "err");
        return { ok: false, message: res.message };
      }
      await reload();
      const waStatus = res.data.whatsappResult?.status ?? res.data.order.whatsappStatus;
      if (waStatus === "sent") {
        showToast(`${res.data.order.orderNumber} approved and WhatsApp sent.`, "ok");
      } else if (waStatus === "not_configured") {
        showToast(
          `${res.data.order.orderNumber} approved. WhatsApp API not configured yet.`,
          "warn",
        );
      } else if (waStatus === "failed") {
        showToast(`${res.data.order.orderNumber} approved, but WhatsApp send failed.`, "warn");
      } else {
        showToast(`${res.data.order.orderNumber} approved.`, "ok");
      }
      return { ok: true, data: res.data };
    },
    [reload, showToast],
  );

  const addTeamMember = useCallback(
    async (payload: TeamMemberPayload): Promise<{ ok: true } | { ok: false; message: string }> => {
      const res = await postTeamMember(payload);
      if (!res.ok) return { ok: false, message: res.message };
      await reload();
      showToast(`Added ${res.data.name} (${res.data.role}).`, "ok");
      return { ok: true };
    },
    [reload, showToast],
  );

  const toggleUserStatus = useCallback(
    async (userId: string, current: "Active" | "Inactive") => {
      const next = current === "Active" ? "Inactive" : "Active";
      const res = await patchTeamMemberStatus(userId, next);
      if (!res.ok) {
        showToast(res.message, "err");
        return;
      }
      await reload();
      showToast(`${res.data.name} is now ${next}.`, "ok");
    },
    [reload, showToast],
  );

  const changeUserRole = useCallback(
    async (userId: string, role: "employee" | "admin" | "manager") => {
      const res = await patchTeamMemberRole(userId, role);
      if (!res.ok) {
        showToast(res.message, "err");
        return;
      }
      await reload();
      showToast(`${res.data.name} role changed to ${role}.`, "ok");
    },
    [reload, showToast],
  );

  const updateUserDistributors = useCallback(
    async (
      userId: string,
      assignedDistributors: string[],
    ): Promise<{ ok: true } | { ok: false; message: string }> => {
      const primary = assignedDistributors[0] ?? "";
      const res = await patchTeamMemberDistributors(userId, assignedDistributors, primary);
      if (!res.ok) {
        showToast(res.message, "err");
        return { ok: false, message: res.message };
      }
      await reload();
      showToast(`Updated distributors for ${res.data.name}.`, "ok");
      return { ok: true };
    },
    [reload, showToast],
  );

  const addDistributor = useCallback(
    async (payload: DistributorPayload): Promise<{ ok: true } | { ok: false; message: string }> => {
      const res = await postDistributor(payload);
      if (!res.ok) return { ok: false, message: res.message };
      await reload();
      showToast(`Added distributor ${res.data.name}.`, "ok");
      return { ok: true };
    },
    [reload, showToast],
  );

  const toggleDistributorWhatsapp = useCallback(
    async (distributorId: string, current: "Verified" | "Pending") => {
      const next = current === "Verified" ? "Pending" : "Verified";
      const res = await patchDistributorWhatsappStatus(distributorId, next);
      if (!res.ok) {
        showToast(res.message, "err");
        return;
      }
      await reload();
      showToast(`${res.data.name} WhatsApp marked ${next}.`, "ok");
    },
    [reload, showToast],
  );

  const addProduct = useCallback(
    async (payload: ProductPayload): Promise<{ ok: true } | { ok: false; message: string }> => {
      const res = await createProductApi(payload);
      if (!res.ok) return { ok: false, message: res.message };
      await reload();
      showToast(`Added medicine ${res.data.name}.`, "ok");
      return { ok: true };
    },
    [reload, showToast],
  );

  const editProduct = useCallback(
    async (
      productId: string,
      payload: Partial<ProductPayload>,
    ): Promise<{ ok: true } | { ok: false; message: string }> => {
      const res = await updateProductApi(productId, payload);
      if (!res.ok) return { ok: false, message: res.message };
      await reload();
      showToast(`Updated ${res.data.name}.`, "ok");
      return { ok: true };
    },
    [reload, showToast],
  );

  const downloadReport = useCallback(
    (type: "attendance" | "visits" | "orders" | "locations") => {
      void downloadReportCsv(type).then((res) => {
        if (!res.ok) showToast(res.message, "err");
      });
    },
    [showToast],
  );

  const logout = useCallback(async () => {
    await logoutSession();
    setSession(null);
    setDemoState(null);
    router.replace("/");
  }, [router]);

  return (
    <AdminContext.Provider
      value={{
        session,
        demoState,
        loading,
        error,
        toast,
        showToast,
        reload,
        reviewOrder,
        approveOrder,
        addTeamMember,
        toggleUserStatus,
        changeUserRole,
        updateUserDistributors,
        addDistributor,
        toggleDistributorWhatsapp,
        addProduct,
        editProduct,
        downloadReport,
        logout,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdminContext(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdminContext must be used inside AdminProvider");
  }
  return ctx;
}
