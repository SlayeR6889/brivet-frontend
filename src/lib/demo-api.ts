import { z } from "zod";
import { publicEnv } from "./env";

export const userRoleSchema = z.enum(["employee", "admin"]);
export const userStatusSchema = z.enum(["Active", "Inactive"]);
export const syncStatusSchema = z.enum(["Synced", "Pending Sync"]);
export const orderStatusSchema = z.enum(["Pending", "Approved", "Rejected"]);
export const visitOutcomeSchema = z.enum([
  "Order Discussed",
  "Follow-up Scheduled",
  "Product Demo",
  "General Check-in",
]);

export const demoUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: userRoleSchema,
  status: userStatusSchema,
  territoryLabel: z.string(),
  createdAt: z.string(),
});

export const demoProductSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  unit: z.string(),
  unitPrice: z.number(),
});

export const demoAttendanceSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  date: z.string(),
  checkInAt: z.string(),
  checkOutAt: z.string().nullable(),
  locationMode: z.literal("none"),
  syncStatus: syncStatusSchema,
});

export const demoVisitSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  outletName: z.string(),
  contactName: z.string(),
  phone: z.string(),
  outcome: visitOutcomeSchema,
  notes: z.string(),
  visitedAt: z.string(),
  locationMode: z.literal("none"),
  syncStatus: syncStatusSchema,
});

export const demoOrderLineSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  lineTotal: z.number(),
});

export const demoOrderSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  userId: z.string(),
  userName: z.string(),
  outletName: z.string(),
  lines: z.array(demoOrderLineSchema),
  totalAmount: z.number(),
  notes: z.string(),
  status: orderStatusSchema,
  createdAt: z.string(),
  reviewedBy: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  syncStatus: syncStatusSchema,
});

export const locationSourceSchema = z.enum(["capacitor-android", "browser-pwa", "demo-seed"]);
export const locationModeSchema = z.enum(["one-shot", "foreground-watch", "background-service"]);

export const demoLocationPointSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  lat: z.number(),
  lng: z.number(),
  accuracyMeters: z.number().nullable(),
  source: locationSourceSchema,
  mode: locationModeSchema,
  simulated: z.boolean().optional(),
  capturedAt: z.string(),
  receivedAt: z.string(),
});

export const demoAuditLogSchema = z.object({
  id: z.string(),
  actorName: z.string(),
  action: z.string(),
  target: z.string(),
  createdAt: z.string(),
});

export const demoStateSchema = z.object({
  users: z.array(demoUserSchema),
  products: z.array(demoProductSchema),
  attendance: z.array(demoAttendanceSchema),
  visits: z.array(demoVisitSchema),
  orders: z.array(demoOrderSchema),
  locations: z.array(demoLocationPointSchema).default([]),
  auditLogs: z.array(demoAuditLogSchema),
  meta: z
    .object({
      storage: z.string(),
      tier: z.string(),
      note: z.string(),
    })
    .optional(),
});

export type DemoUser = z.infer<typeof demoUserSchema>;
export type DemoProduct = z.infer<typeof demoProductSchema>;
export type DemoAttendance = z.infer<typeof demoAttendanceSchema>;
export type DemoVisit = z.infer<typeof demoVisitSchema>;
export type DemoOrder = z.infer<typeof demoOrderSchema>;
export type DemoLocationPoint = z.infer<typeof demoLocationPointSchema>;
export type DemoAuditLog = z.infer<typeof demoAuditLogSchema>;
export type DemoState = z.infer<typeof demoStateSchema>;
export type VisitOutcome = z.infer<typeof visitOutcomeSchema>;

export type QueuedOperation =
  | {
      id: string;
      type: "check-in";
      label: string;
      queuedAt: string;
      payload: { userId: string; timestamp: string };
    }
  | {
      id: string;
      type: "check-out";
      label: string;
      queuedAt: string;
      payload: { userId: string; timestamp: string };
    }
  | {
      id: string;
      type: "visit";
      label: string;
      queuedAt: string;
      payload: {
        userId: string;
        outletName: string;
        contactName: string;
        phone: string;
        outcome: VisitOutcome;
        notes: string;
        visitedAt: string;
      };
    }
  | {
      id: string;
      type: "order";
      label: string;
      queuedAt: string;
      payload: {
        userId: string;
        outletName: string;
        notes: string;
        lines: Array<{ productId: string; quantity: number }>;
        createdAt: string;
      };
    }
  | {
      id: string;
      type: "location";
      label: string;
      queuedAt: string;
      payload: {
        userId: string;
        lat: number;
        lng: number;
        accuracyMeters: number | null;
        source: "capacitor-android" | "browser-pwa" | "demo-seed";
        mode: "one-shot" | "foreground-watch" | "background-service";
        simulated?: boolean;
        capturedAt: string;
      };
    };

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${publicEnv.apiBaseUrl}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {}),
      },
      cache: "no-store",
      signal: controller.signal,
    });

    const body = (await response.json()) as {
      data?: T;
      error?: { message?: string };
    };

    if (!response.ok || body.data === undefined) {
      return {
        ok: false,
        message: body.error?.message ?? `Request failed (HTTP ${response.status}).`,
      };
    }

    return { ok: true, data: body.data };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error && error.name === "AbortError"
          ? "Backend timed out after 8 seconds."
          : "Could not reach the Brivet backend API.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchDemoBootstrap() {
  const res = await apiRequest<unknown>("/api/v1/demo/bootstrap");
  if (!res.ok) return res;
  const parsed = demoStateSchema.safeParse(res.data);
  if (!parsed.success) {
    return { ok: false as const, message: "Demo payload failed validation." };
  }
  return { ok: true as const, data: parsed.data };
}

export function postCheckIn(userId: string, timestamp?: string) {
  return apiRequest<DemoAttendance>("/api/v1/demo/attendance/check-in", {
    method: "POST",
    body: JSON.stringify({ userId, ...(timestamp ? { timestamp } : {}) }),
  });
}

export function postCheckOut(userId: string, timestamp?: string) {
  return apiRequest<DemoAttendance>("/api/v1/demo/attendance/check-out", {
    method: "POST",
    body: JSON.stringify({ userId, ...(timestamp ? { timestamp } : {}) }),
  });
}

export function postVisit(payload: {
  userId: string;
  outletName: string;
  contactName: string;
  phone: string;
  outcome: VisitOutcome;
  notes: string;
}) {
  return apiRequest<DemoVisit>("/api/v1/demo/visits", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function postOrder(payload: {
  userId: string;
  outletName: string;
  notes: string;
  lines: Array<{ productId: string; quantity: number }>;
}) {
  return apiRequest<DemoOrder>("/api/v1/demo/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function patchOrderStatus(
  orderId: string,
  status: "Approved" | "Rejected",
  actorName: string,
) {
  return apiRequest<DemoOrder>(`/api/v1/demo/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, actorName }),
  });
}

export function postTeamMember(payload: {
  name: string;
  email: string;
  role: "employee" | "admin";
  territoryLabel: string;
  actorName: string;
}) {
  return apiRequest<DemoUser>("/api/v1/demo/team", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function patchTeamMemberStatus(
  userId: string,
  status: "Active" | "Inactive",
  actorName: string,
) {
  return apiRequest<DemoUser>(`/api/v1/demo/team/${encodeURIComponent(userId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, actorName }),
  });
}

export function postLocationPoint(payload: {
  userId: string;
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  source: "capacitor-android" | "browser-pwa" | "demo-seed";
  mode: "one-shot" | "foreground-watch" | "background-service";
  simulated?: boolean;
  capturedAt: string;
}) {
  return apiRequest<DemoLocationPoint>("/api/v1/demo/locations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function postSyncBatch(operations: QueuedOperation[]) {
  return apiRequest<{
    syncedCount: number;
    failedCount: number;
    state: DemoState;
  }>("/api/v1/demo/sync", {
    method: "POST",
    body: JSON.stringify({
      operations: operations.map(({ type, payload }) => ({ type, payload })),
    }),
  });
}

export function postResetDemo() {
  return apiRequest<DemoState>("/api/v1/demo/reset", { method: "POST" });
}

export function getReportCsvUrl(type: "attendance" | "visits" | "orders" | "locations"): string {
  return `${publicEnv.apiBaseUrl}/api/v1/demo/reports/${type}.csv`;
}
