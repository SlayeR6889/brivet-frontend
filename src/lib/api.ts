import { z } from "zod";
import { publicEnv } from "./env";

export const healthResponseSchema = z.object({
  data: z.object({
    status: z.string(),
    service: z.string(),
    tier: z.enum(["starter", "business", "advanced"]),
    uptimeSeconds: z.number(),
    timestamp: z.string(),
  }),
  requestId: z.string(),
});

export type HealthPayload = z.infer<typeof healthResponseSchema>["data"];

export const metaResponseSchema = z.object({
  data: z.object({
    name: z.string(),
    apiVersion: z.string(),
    tier: z.enum(["starter", "business", "advanced"]),
    environment: z.string(),
    features: z.object({
      manualVisits: z.boolean(),
      orderEntry: z.boolean(),
      attendance: z.boolean(),
      gpsCheckIn: z.boolean(),
      visitPhotos: z.boolean(),
      backgroundTracking: z.boolean(),
    }),
  }),
  requestId: z.string(),
});

export type MetaPayload = z.infer<typeof metaResponseSchema>["data"];

export type ApiResult<T> =
  | { ok: true; data: T; requestId: string; latencyMs: number }
  | { ok: false; message: string; latencyMs: number };

async function fetchJson<T>(
  path: string,
  schema: z.ZodType<{ data: T; requestId: string }>,
): Promise<ApiResult<T>> {
  const startedAt = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${publicEnv.apiBaseUrl}${path}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });

    const latencyMs = Math.round(performance.now() - startedAt);

    if (!response.ok) {
      return {
        ok: false,
        message: `Backend returned HTTP ${response.status}.`,
        latencyMs,
      };
    }

    const body: unknown = await response.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Backend response did not match the expected schema.",
        latencyMs,
      };
    }

    return {
      ok: true,
      data: parsed.data.data,
      requestId: parsed.data.requestId,
      latencyMs,
    };
  } catch (error) {
    const latencyMs = Math.round(performance.now() - startedAt);
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "Request timed out after 5 seconds."
        : "Unable to reach the backend API. Confirm brivet-backend is running and CORS allows this origin.";

    return { ok: false, message, latencyMs };
  } finally {
    clearTimeout(timeout);
  }
}

export function getBackendHealth(): Promise<ApiResult<HealthPayload>> {
  return fetchJson("/api/v1/health", healthResponseSchema);
}

export function getBackendMeta(): Promise<ApiResult<MetaPayload>> {
  return fetchJson("/api/v1/meta", metaResponseSchema);
}
