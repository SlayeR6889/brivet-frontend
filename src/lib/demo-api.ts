import { z } from "zod";
import { getStoredSession, refreshStoredSession, saveStoredSession } from "./auth";
import { publicEnv } from "./env";

export const userRoleSchema = z.enum(["employee", "admin", "manager"]);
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
  employeeCode: z.string().optional(),
  phone: z.string().optional(),
  assignedDistributor: z.string().optional(),
  assignedDistributors: z.array(z.string()).default([]).optional(),
  createdAt: z.string().optional(),
});

export const demoProductSchema = z.object({
  id: z.string(),
  sku: z.string(),
  name: z.string(),
  unit: z.string(),
  unitPrice: z.number(),
  strength: z.string().optional(),
  category: z.string().optional(),
  isActive: z.boolean().default(true),
});

export const distributorWhatsappStatusSchema = z.enum(["Verified", "Pending"]);

export const demoDistributorSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  contactName: z.string().default(""),
  coverage: z.string(),
  phone: z.string(),
  whatsappStatus: distributorWhatsappStatusSchema.default("Pending"),
  status: userStatusSchema.default("Active"),
  createdAt: z.string().optional(),
});

export const demoAttendanceSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  date: z.string(),
  checkInAt: z.string(),
  checkOutAt: z.string().nullable(),
  locationMode: z.string(),
  syncStatus: syncStatusSchema,
});

export const demoVisitSchema = z.object({
  id: z.string(),
  visitCode: z.string().optional(),
  userId: z.string(),
  userName: z.string(),
  outletName: z.string(),
  contactName: z.string(),
  phone: z.string(),
  outcome: visitOutcomeSchema,
  notes: z.string(),
  visitedAt: z.string(),
  locationMode: z.string(),
  syncStatus: syncStatusSchema,
  licenseNumber: z.string().optional(),
  distributorId: z.string().optional(),
  distributorName: z.string().optional(),
  proofPhotoDataUrl: z.string().optional(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  accuracyMeters: z.number().nullable().optional(),
});

export const demoOrderLineSchema = z.object({
  productId: z.string(),
  productName: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  lineTotal: z.number(),
});

export const orderWhatsappStatusSchema = z.enum(["not_sent", "sent", "failed", "not_configured"]);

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
  approvedAt: z.string().nullable().optional(),
  approvedBy: z.string().nullable().optional(),
  whatsappStatus: orderWhatsappStatusSchema.optional(),
  whatsappSentAt: z.string().nullable().optional(),
  whatsappMessageId: z.string().nullable().optional(),
  whatsappError: z.string().nullable().optional(),
  whatsappNumber: z.string().nullable().optional(),
  syncStatus: syncStatusSchema,
  visitId: z.string().optional(),
  licenseNumber: z.string().optional(),
  distributorId: z.string().optional(),
  distributorName: z.string().optional(),
  proofPhotoDataUrl: z.string().optional(),
});

export const locationSourceSchema = z.enum(["capacitor-android", "browser-pwa"]);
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
  distributors: z.array(demoDistributorSchema).default([]),
  attendance: z.array(demoAttendanceSchema),
  visits: z.array(demoVisitSchema),
  orders: z.array(demoOrderSchema),
  locations: z.array(demoLocationPointSchema).default([]),
  auditLogs: z.array(demoAuditLogSchema),
  meta: z
    .object({
      storage: z.string(),
      tier: z.string(),
      role: z.string().optional(),
      note: z.string(),
    })
    .optional(),
});

export type DemoUser = z.infer<typeof demoUserSchema>;
export type DemoProduct = z.infer<typeof demoProductSchema>;
export type DemoDistributor = z.infer<typeof demoDistributorSchema>;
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
      payload: { timestamp: string };
    }
  | {
      id: string;
      type: "check-out";
      label: string;
      queuedAt: string;
      payload: { timestamp: string };
    }
  | {
      id: string;
      type: "visit";
      label: string;
      queuedAt: string;
      payload: {
        outletName: string;
        contactName: string;
        phone: string;
        outcome: VisitOutcome;
        notes: string;
        visitedAt: string;
        licenseNumber?: string;
        distributorId?: string;
        distributorName?: string;
        proofPhotoDataUrl?: string;
        lat?: number | null;
        lng?: number | null;
        accuracyMeters?: number | null;
      };
    }
  | {
      id: string;
      type: "order";
      label: string;
      queuedAt: string;
      payload: {
        outletName: string;
        notes: string;
        lines: Array<{ productId: string; quantity: number }>;
        createdAt: string;
        visitId?: string;
        licenseNumber?: string;
        distributorId?: string;
        distributorName?: string;
        proofPhotoDataUrl?: string;
      };
    }
  | {
      id: string;
      type: "location";
      label: string;
      queuedAt: string;
      payload: {
        lat: number;
        lng: number;
        accuracyMeters: number | null;
        source: "capacitor-android" | "browser-pwa";
        mode: "one-shot" | "foreground-watch" | "background-service";
        simulated?: boolean;
        capturedAt: string;
      };
    };

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
): Promise<{ ok: true; data: T } | { ok: false; message: string; unauthorized?: boolean }> {
  const session = getStoredSession();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(`${publicEnv.apiBaseUrl}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {}),
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {}),
      },
      cache: "no-store",
      signal: controller.signal,
    });

    if (response.status === 401 && retryOn401 && session?.refreshToken) {
      const refreshResult = await refreshStoredSession();
      if (refreshResult.session) {
        return apiRequest<T>(path, options, false);
      }
      if (refreshResult.definitiveAuthError) {
        saveStoredSession(null);
        return {
          ok: false,
          unauthorized: true,
          message: "Session expired. Please sign in again.",
        };
      }
      return {
        ok: false,
        message: "Temporary connection issue while refreshing session. You are still signed in.",
      };
    }

    const body = (await response.json()) as {
      data?: T;
      error?: { message?: string };
    };

    if (!response.ok || body.data === undefined) {
      return {
        ok: false,
        ...(response.status === 401 ? { unauthorized: true } : {}),
        message: body.error?.message ?? `Request failed (HTTP ${response.status}).`,
      };
    }

    return { ok: true, data: body.data };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error && error.name === "AbortError"
          ? "Backend timed out after 10 seconds."
          : "Could not reach the Brivet backend API.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchDemoBootstrap() {
  const res = await apiRequest<unknown>("/api/v1/app/bootstrap");
  if (!res.ok) return res;
  const parsed = demoStateSchema.safeParse(res.data);
  if (!parsed.success) {
    return { ok: false as const, message: "Server response failed validation." };
  }
  return { ok: true as const, data: parsed.data };
}

export function postCheckIn(timestamp?: string) {
  return apiRequest<DemoAttendance>("/api/v1/app/attendance/check-in", {
    method: "POST",
    body: JSON.stringify(timestamp ? { timestamp } : {}),
  });
}

export function postCheckOut(timestamp?: string) {
  return apiRequest<DemoAttendance>("/api/v1/app/attendance/check-out", {
    method: "POST",
    body: JSON.stringify(timestamp ? { timestamp } : {}),
  });
}

export function postVisit(payload: {
  outletName: string;
  contactName: string;
  phone: string;
  outcome: VisitOutcome;
  notes: string;
  licenseNumber?: string;
  distributorId?: string;
  distributorName?: string;
  proofPhotoDataUrl?: string;
  lat?: number | null;
  lng?: number | null;
  accuracyMeters?: number | null;
  visitedAt?: string;
}) {
  return apiRequest<DemoVisit>("/api/v1/app/visits", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function postOrder(payload: {
  outletName: string;
  notes: string;
  lines: Array<{ productId: string; quantity: number }>;
  visitId?: string;
  licenseNumber?: string;
  distributorId?: string;
  distributorName?: string;
  proofPhotoDataUrl?: string;
}) {
  return apiRequest<DemoOrder>("/api/v1/app/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type OrderWhatsappStatus = z.infer<typeof orderWhatsappStatusSchema>;

export interface ApproveOrderWhatsappResult {
  status: OrderWhatsappStatus;
  to?: string | null;
  messageId?: string | null;
  error?: string | null;
  waLink?: string | null;
}

export interface ApproveOrderResult {
  order: DemoOrder;
  whatsappResult?: ApproveOrderWhatsappResult;
}

export function patchOrderStatus(orderId: string, status: "Approved" | "Rejected") {
  return apiRequest<DemoOrder>(`/api/v1/app/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function approveOrder(orderId: string) {
  return apiRequest<ApproveOrderResult>(
    `/api/v1/app/orders/${encodeURIComponent(orderId)}/approve`,
    {
      method: "POST",
    },
  );
}

export interface TimelineSegment {
  id: string;
  kind: "stop" | "move";
  startAt: string;
  endAt: string;
  durationMinutes: number;
  pointCount: number;
  distanceKm: number;
  avgSpeedKmh: number;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  centerLat: number;
  centerLng: number;
  pointIds: string[];
}

export interface LocationTimelineResponse {
  userId: string;
  date: string;
  points: DemoLocationPoint[];
  segments: TimelineSegment[];
  summary: {
    totalPoints: number;
    totalDistanceKm: number;
    movingMinutes: number;
    stoppedMinutes: number;
    stopCount: number;
    moveCount: number;
  };
  samplingTargetPerHour: number;
}

export function fetchLocationTimeline(userId: string, date: string) {
  const tzOffsetMinutes = -new Date().getTimezoneOffset();
  const query = new URLSearchParams({
    userId,
    date,
    tzOffsetMinutes: String(tzOffsetMinutes),
  });
  return apiRequest<LocationTimelineResponse>(`/api/v1/app/locations/timeline?${query.toString()}`);
}

export function postTeamMember(payload: {
  name: string;
  email: string;
  role: "employee" | "admin" | "manager";
  territoryLabel: string;
  employeeCode?: string;
  phone?: string;
  assignedDistributor?: string;
  assignedDistributors?: string[];
  password?: string;
}) {
  return apiRequest<DemoUser>("/api/v1/app/team", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function patchTeamMemberDistributors(
  userId: string,
  assignedDistributors: string[],
  assignedDistributor?: string,
) {
  return apiRequest<DemoUser>(`/api/v1/app/team/${encodeURIComponent(userId)}/distributors`, {
    method: "PATCH",
    body: JSON.stringify({
      assignedDistributors,
      ...(assignedDistributor !== undefined ? { assignedDistributor } : {}),
    }),
  });
}

export function patchTeamMemberStatus(userId: string, status: "Active" | "Inactive") {
  return apiRequest<DemoUser>(`/api/v1/app/team/${encodeURIComponent(userId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function patchTeamMemberRole(userId: string, role: "employee" | "admin" | "manager") {
  return apiRequest<DemoUser>(`/api/v1/app/team/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export function createProduct(payload: {
  name: string;
  sku?: string;
  unit: string;
  unitPrice: number;
  strength?: string;
  category?: string;
  isActive?: boolean;
}) {
  return apiRequest<DemoProduct>("/api/v1/app/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProduct(
  productId: string,
  payload: {
    name?: string;
    sku?: string;
    unit?: string;
    unitPrice?: number;
    strength?: string;
    category?: string;
    isActive?: boolean;
  },
) {
  return apiRequest<DemoProduct>(`/api/v1/app/products/${encodeURIComponent(productId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function postDistributor(payload: {
  name: string;
  code?: string;
  contactName?: string;
  coverage: string;
  phone: string;
  whatsappStatus: "Verified" | "Pending";
}) {
  return apiRequest<DemoDistributor>("/api/v1/app/distributors", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function patchDistributorWhatsappStatus(
  distributorId: string,
  whatsappStatus: "Verified" | "Pending",
) {
  return apiRequest<DemoDistributor>(
    `/api/v1/app/distributors/${encodeURIComponent(distributorId)}/whatsapp`,
    {
      method: "PATCH",
      body: JSON.stringify({ whatsappStatus }),
    },
  );
}

export function postLocationPoint(payload: {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  source: "capacitor-android" | "browser-pwa";
  mode: "one-shot" | "foreground-watch" | "background-service";
  simulated?: boolean;
  capturedAt: string;
}) {
  return apiRequest<DemoLocationPoint>("/api/v1/app/locations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function postSyncBatch(operations: QueuedOperation[]) {
  return apiRequest<{ syncedCount: number; failedCount: number }>("/api/v1/app/sync", {
    method: "POST",
    body: JSON.stringify({
      operations: operations.map(({ type, payload }) => ({ type, payload })),
    }),
  });
}

export async function downloadReportCsv(
  type: "attendance" | "visits" | "orders" | "locations",
): Promise<{ ok: true } | { ok: false; message: string }> {
  const session = getStoredSession();
  if (!session?.accessToken) {
    return { ok: false, message: "Please sign in as admin to download reports." };
  }
  try {
    const res = await fetch(`${publicEnv.apiBaseUrl}/api/v1/app/reports/${type}.csv`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, message: `Report download failed (HTTP ${res.status}).` };
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `brivet-${type}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return { ok: true };
  } catch {
    return { ok: false, message: "Could not download CSV report." };
  }
}
