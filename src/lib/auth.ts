import { z } from "zod";
import { publicEnv } from "./env";
import { stopNativeLocationService, updateNativeLocationToken } from "./native-location";

export const authRoleSchema = z.enum(["admin", "employee", "manager"]);

export const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: authRoleSchema,
  status: z.enum(["Active", "Inactive"]),
  territoryLabel: z.string(),
});

export const authSessionSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.string(),
  user: authUserSchema,
});

export const authConfigSchema = z.object({
  methods: z.array(z.string()),
  clerkEnabled: z.boolean().optional(),
  emailOtpReady: z.boolean(),
  emailProvider: z.string(),
  roles: z.array(authRoleSchema),
});

export type AuthRole = z.infer<typeof authRoleSchema>;
export type AuthUser = z.infer<typeof authUserSchema>;
export type AuthSession = z.infer<typeof authSessionSchema>;
export type AuthConfig = z.infer<typeof authConfigSchema>;

const AUTH_STORAGE_KEY = "brivet_auth_session_v1";

export function getStoredSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = authSessionSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors.
  }
}

async function authFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ ok: true; data: T } | { ok: false; message: string; status: number }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${publicEnv.apiBaseUrl}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {}),
      },
      cache: "no-store",
      signal: controller.signal,
    });
    const body = (await res.json()) as { data?: T; error?: { message?: string } };
    if (!res.ok || body.data === undefined) {
      return {
        ok: false,
        status: res.status,
        message: body.error?.message ?? `Request failed (HTTP ${res.status}).`,
      };
    }
    return { ok: true, data: body.data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      message:
        err instanceof Error && err.name === "AbortError"
          ? "Request timed out."
          : "Could not reach the Brivet backend API.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function fetchAuthConfig() {
  return authFetch<AuthConfig>("/api/v1/auth/config");
}

export async function loginWithPassword(email: string, password: string) {
  const res = await authFetch<AuthSession>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (res.ok) saveStoredSession(res.data);
  return res;
}

export function requestEmailOtp(email: string) {
  return authFetch<{ sent: boolean; message: string; expiresInSeconds?: number }>(
    "/api/v1/auth/otp/request",
    {
      method: "POST",
      body: JSON.stringify({ email }),
    },
  );
}

export async function verifyEmailOtp(email: string, code: string) {
  const res = await authFetch<AuthSession>("/api/v1/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
  if (res.ok) saveStoredSession(res.data);
  return res;
}

export async function exchangeClerkToken(token: string) {
  const res = await authFetch<AuthSession>("/api/v1/auth/clerk", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
  if (res.ok) saveStoredSession(res.data);
  return res;
}

export interface RefreshResult {
  session: AuthSession | null;
  definitiveAuthError: boolean;
}

let inFlightRefresh: Promise<RefreshResult> | null = null;

export async function refreshStoredSession(): Promise<RefreshResult> {
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    const current = getStoredSession();
    if (!current?.refreshToken) {
      return { session: null, definitiveAuthError: true };
    }

    const res = await authFetch<AuthSession>("/api/v1/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    });

    if (!res.ok) {
      // Only log out when the server explicitly rejects the refresh token (401/403).
      // Keep the session intact on temporary offline blips, timeouts, or 5xx errors.
      const definitiveAuthError = res.status === 401 || res.status === 403;
      if (definitiveAuthError) {
        saveStoredSession(null);
      }
      return { session: null, definitiveAuthError };
    }

    saveStoredSession(res.data);
    void updateNativeLocationToken(res.data.accessToken);
    return { session: res.data, definitiveAuthError: false };
  })().finally(() => {
    inFlightRefresh = null;
  });

  return inFlightRefresh;
}

export async function logoutSession(): Promise<void> {
  const current = getStoredSession();
  saveStoredSession(null);
  void stopNativeLocationService();
  try {
    window.localStorage.removeItem("brivet_bg_tracking_active_v1");
  } catch {
    // Ignore storage issues.
  }
  if (current?.refreshToken) {
    await authFetch("/api/v1/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    });
  }
}
