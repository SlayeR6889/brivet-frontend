import { Capacitor, registerPlugin } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

export interface NativeLocationStatus {
  running: boolean;
  hasForegroundPermission: boolean;
  hasBackgroundPermission: boolean;
  batteryOptimizationIgnored: boolean;
  queuedCount: number;
  lastCapturedAt: string | null;
  lastLat: number | null;
  lastLng: number | null;
  lastAccuracy: number | null;
  lastUploadedAt: string | null;
  lastError: string | null;
}

interface BrivetLocationPluginInterface {
  start(options: {
    apiBaseUrl: string;
    accessToken: string;
    intervalMs?: number;
    notificationTitle?: string;
    notificationText?: string;
  }): Promise<NativeLocationStatus>;
  updateToken(options: { accessToken: string }): Promise<void>;
  stop(): Promise<NativeLocationStatus>;
  getStatus(): Promise<NativeLocationStatus>;
  flushQueue(): Promise<NativeLocationStatus>;
  requestBatteryOptimizationExemption(): Promise<NativeLocationStatus>;
  openAppSettings(): Promise<void>;
}

const BrivetLocation = registerPlugin<BrivetLocationPluginInterface>("BrivetLocation");

export function isAndroidNative(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function startNativeLocationService(options: {
  apiBaseUrl: string;
  accessToken: string;
  intervalMs?: number;
  notificationTitle?: string;
  notificationText?: string;
}): Promise<{ ok: true; status: NativeLocationStatus } | { ok: false; message: string }> {
  if (!isAndroidNative()) {
    return {
      ok: false,
      message: "Native background GPS service is available inside the Brivet Android APK.",
    };
  }
  try {
    const perms = await Geolocation.checkPermissions();
    if (perms.location !== "granted") {
      const requested = await Geolocation.requestPermissions({ permissions: ["location"] });
      if (requested.location !== "granted") {
        return {
          ok: false,
          message:
            "Location permission is required. Allow location access (ideally 'Allow all the time') in Android settings.",
        };
      }
    }
    const status = await BrivetLocation.start(options);
    return { ok: true, status };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? err.message : "Could not start native background GPS service.",
    };
  }
}

export async function updateNativeLocationToken(accessToken: string): Promise<void> {
  if (!isAndroidNative() || !accessToken.trim()) return;
  try {
    await BrivetLocation.updateToken({ accessToken: accessToken.trim() });
  } catch {
    // Ignore when native service is unavailable or stopped.
  }
}

export async function stopNativeLocationService(): Promise<NativeLocationStatus | null> {
  if (!isAndroidNative()) return null;
  try {
    return await BrivetLocation.stop();
  } catch {
    return null;
  }
}

export async function getNativeLocationStatus(): Promise<NativeLocationStatus | null> {
  if (!isAndroidNative()) return null;
  try {
    return await BrivetLocation.getStatus();
  } catch {
    return null;
  }
}

export async function flushNativeLocationQueue(): Promise<NativeLocationStatus | null> {
  if (!isAndroidNative()) return null;
  try {
    return await BrivetLocation.flushQueue();
  } catch {
    return null;
  }
}

export async function requestNativeBatteryExemption(): Promise<NativeLocationStatus | null> {
  if (!isAndroidNative()) return null;
  try {
    return await BrivetLocation.requestBatteryOptimizationExemption();
  } catch {
    return null;
  }
}

export async function openNativeAppSettings(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    await BrivetLocation.openAppSettings();
  } catch {
    // Ignore unsupported platform errors.
  }
}
