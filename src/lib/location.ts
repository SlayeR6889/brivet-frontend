import { Capacitor, registerPlugin } from "@capacitor/core";
import { Geolocation, type Position } from "@capacitor/geolocation";
import type {
  BackgroundGeolocationPlugin,
  Location as BgLocation,
} from "@capacitor-community/background-geolocation";

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");

export type LocationSource = "capacitor-android" | "browser-pwa";

export interface GpsSnapshot {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  capturedAt: string;
  source: LocationSource;
  mode: "one-shot" | "foreground-watch" | "background-service";
  simulated?: boolean;
}

export type GpsResult =
  | { ok: true; snapshot: GpsSnapshot }
  | { ok: false; code: "denied" | "unavailable" | "timeout" | "unsupported"; message: string };

function getSource(): LocationSource {
  return Capacitor.isNativePlatform() ? "capacitor-android" : "browser-pwa";
}

function toSnapshot(pos: Position, mode: GpsSnapshot["mode"]): GpsSnapshot {
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracyMeters:
      typeof pos.coords.accuracy === "number" ? Math.round(pos.coords.accuracy) : null,
    capturedAt: new Date(pos.timestamp || Date.now()).toISOString(),
    source: getSource(),
    mode,
  };
}

function fromBgLocation(loc: BgLocation): GpsSnapshot {
  return {
    lat: loc.latitude,
    lng: loc.longitude,
    accuracyMeters: typeof loc.accuracy === "number" ? Math.round(loc.accuracy) : null,
    capturedAt: new Date(loc.time ?? Date.now()).toISOString(),
    source: "capacitor-android",
    mode: "background-service",
    simulated: Boolean(loc.simulated),
  };
}

function mapError(error: unknown): GpsResult {
  const rawMessage = error instanceof Error ? error.message : String(error ?? "");
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("denied") ||
    lower.includes("permission") ||
    lower.includes("not_authorized")
  ) {
    return {
      ok: false,
      code: "denied",
      message:
        "Location permission was denied. Enable location access in Android/browser settings to capture GPS.",
    };
  }
  if (lower.includes("timeout")) {
    return {
      ok: false,
      code: "timeout",
      message: "GPS timed out. Move near a window or outdoors and try again.",
    };
  }
  if (lower.includes("not supported") || lower.includes("unavailable")) {
    return {
      ok: false,
      code: "unavailable",
      message: "Location services are unavailable or turned off on this device.",
    };
  }
  return {
    ok: false,
    code: "unavailable",
    message: rawMessage || "Could not read GPS location on this device.",
  };
}

export function isNativeCapacitor(): boolean {
  return Capacitor.isNativePlatform();
}

export async function captureOneShotGps(): Promise<GpsResult> {
  try {
    if (Capacitor.isNativePlatform()) {
      const perms = await Geolocation.checkPermissions();
      if (perms.location !== "granted") {
        const requested = await Geolocation.requestPermissions({ permissions: ["location"] });
        if (requested.location !== "granted") {
          return {
            ok: false,
            code: "denied",
            message: "Android location permission was denied. GPS was not recorded.",
          };
        }
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12_000,
        maximumAge: 0,
      });
      return { ok: true, snapshot: toSnapshot(pos, "one-shot") };
    }

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return {
        ok: false,
        code: "unsupported",
        message: "This browser does not support Geolocation.",
      };
    }

    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 12_000,
      maximumAge: 0,
    });
    return { ok: true, snapshot: toSnapshot(pos, "one-shot") };
  } catch (error) {
    return mapError(error);
  }
}

export async function startForegroundGpsWatch(
  onUpdate: (result: GpsResult) => void,
): Promise<{ ok: true; watchId: string } | { ok: false; message: string }> {
  try {
    if (Capacitor.isNativePlatform()) {
      const perms = await Geolocation.checkPermissions();
      if (perms.location !== "granted") {
        const requested = await Geolocation.requestPermissions({ permissions: ["location"] });
        if (requested.location !== "granted") {
          return { ok: false, message: "Android location permission was denied." };
        }
      }
    } else if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return { ok: false, message: "This browser does not support Geolocation." };
    }

    const watchId = await Geolocation.watchPosition(
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5_000 },
      (position, err) => {
        if (err) {
          onUpdate(mapError(err));
          return;
        }
        if (position) {
          onUpdate({ ok: true, snapshot: toSnapshot(position, "foreground-watch") });
        }
      },
    );

    return { ok: true, watchId };
  } catch (error) {
    const mapped = mapError(error);
    return { ok: false, message: mapped.ok ? "Failed to start watch." : mapped.message };
  }
}

export async function stopForegroundGpsWatch(watchId: string): Promise<void> {
  try {
    await Geolocation.clearWatch({ id: watchId });
  } catch {
    // Ignore errors when clearing an already-stopped watch.
  }
}

export async function startBackgroundGpsTracking(
  onUpdate: (result: GpsResult) => void,
): Promise<{ ok: true; watcherId: string } | { ok: false; message: string }> {
  if (!Capacitor.isNativePlatform()) {
    return {
      ok: false,
      message:
        "Background tracking requires the installed Brivet Android APK. Use Foreground Watch in the browser PWA.",
    };
  }

  try {
    // Check and request location permissions BEFORE calling addWatcher().
    // @capacitor-community/background-geolocation's Android plugin falls through
    // without returning when permission is missing, swallowing SecurityException
    // and leaving a "live" watcher that emits zero GPS points.
    const perms = await Geolocation.checkPermissions();
    if (perms.location !== "granted") {
      const requested = await Geolocation.requestPermissions({ permissions: ["location"] });
      if (requested.location !== "granted") {
        return {
          ok: false,
          message:
            "Location permission is required. Set Brivet Location to 'Allow all the time' in Android Settings.",
        };
      }
    }

    const watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: "Brivet Duty Tracking Active",
        backgroundMessage:
          "Recording work-hours location in the background. Tap to return to Brivet.",
        requestPermissions: true,
        stale: false,
        distanceFilter: 0,
      },
      (position, err) => {
        if (err) {
          onUpdate(mapError(err));
          return;
        }
        if (position) {
          onUpdate({ ok: true, snapshot: fromBgLocation(position) });
        }
      },
    );
    return { ok: true, watcherId };
  } catch (error) {
    const mapped = mapError(error);
    return {
      ok: false,
      message: mapped.ok ? "Failed to start background tracking." : mapped.message,
    };
  }
}

export async function stopBackgroundGpsTracking(watcherId: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await BackgroundGeolocation.removeWatcher({ id: watcherId });
  } catch {
    // Ignore errors when removing an already-stopped watcher.
  }
}

export async function openDeviceLocationSettings(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await BackgroundGeolocation.openSettings();
  } catch {
    // Ignore unsupported platform errors.
  }
}
