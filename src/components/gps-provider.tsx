"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getStoredSession } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import {
  captureOneShotGps,
  isNativeCapacitor,
  openDeviceLocationSettings,
  startBackgroundGpsTracking,
  startForegroundGpsWatch,
  stopBackgroundGpsTracking,
  stopForegroundGpsWatch,
  type GpsSnapshot,
} from "@/lib/location";
import {
  flushNativeLocationQueue,
  getNativeLocationStatus,
  isAndroidNative,
  openNativeAppSettings,
  requestNativeBatteryExemption,
  startNativeLocationService,
  stopNativeLocationService,
  updateNativeLocationToken,
  type NativeLocationStatus,
} from "@/lib/native-location";

const GPS_STORAGE_KEY = "brivet_last_gps_snapshot_v1";
const BG_TRACKING_FLAG_KEY = "brivet_bg_tracking_active_v1";
const SAVE_INTERVAL_MS = 10_000; // 6 points per minute = 360 points per hour

function setBgTrackingFlag(active: boolean) {
  try {
    if (active) {
      window.localStorage.setItem(BG_TRACKING_FLAG_KEY, "true");
    } else {
      window.localStorage.removeItem(BG_TRACKING_FLAG_KEY);
    }
  } catch {
    // Ignore storage issues.
  }
}

function getBgTrackingFlag(): boolean {
  try {
    return window.localStorage.getItem(BG_TRACKING_FLAG_KEY) === "true";
  } catch {
    return false;
  }
}

export type GpsSyncState = "idle" | "syncing" | "synced" | "queued" | "error";

interface GpsTrackerContextValue {
  snapshot: GpsSnapshot | null;
  watchId: string | null;
  bgWatcherId: string | null;
  busy: boolean;
  startingWatch: boolean;
  startingBg: boolean;
  error: string | null;
  isNative: boolean;
  isAndroid: boolean;
  nativeStatus: NativeLocationStatus | null;
  syncState: GpsSyncState;
  syncMessage: string | null;
  isTrackingActive: boolean;
  captureOnce: () => Promise<void>;
  toggleForegroundWatch: () => Promise<void>;
  toggleBackgroundTracking: () => Promise<void>;
  requestBatteryExemption: () => Promise<void>;
  flushNativeQueue: () => Promise<void>;
  openLocationSettings: () => Promise<void>;
  clearError: () => void;
}

const GpsTrackerContext = createContext<GpsTrackerContextValue | null>(null);

interface GpsProviderProps {
  children: ReactNode;
  onPointCaptured?: (snapshot: GpsSnapshot) => Promise<{
    state: GpsSyncState;
    message?: string;
  }>;
}

export function GpsProvider({ children, onPointCaptured }: GpsProviderProps) {
  const [snapshot, setSnapshot] = useState<GpsSnapshot | null>(null);
  const [watchId, setWatchId] = useState<string | null>(null);
  const [bgWatcherId, setBgWatcherId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [startingWatch, setStartingWatch] = useState(false);
  const [startingBg, setStartingBg] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNative, setIsNative] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [nativeStatus, setNativeStatus] = useState<NativeLocationStatus | null>(null);
  const [syncState, setSyncState] = useState<GpsSyncState>("idle");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const onPointCapturedRef = useRef(onPointCaptured);
  const watchIdRef = useRef<string | null>(null);
  const bgWatcherIdRef = useRef<string | null>(null);
  const latestSnapshotRef = useRef<GpsSnapshot | null>(null);
  const lastSavedAtRef = useRef<number>(0);

  useEffect(() => {
    onPointCapturedRef.current = onPointCaptured;
  }, [onPointCaptured]);

  const applyNativeStatus = useCallback((status: NativeLocationStatus | null) => {
    if (!status) return;
    setNativeStatus(status);
    if (status.running) {
      bgWatcherIdRef.current = "native-service";
      setBgWatcherId("native-service");
      setBgTrackingFlag(true);
    } else if (bgWatcherIdRef.current === "native-service") {
      bgWatcherIdRef.current = null;
      setBgWatcherId(null);
      setBgTrackingFlag(false);
    }
    if (typeof status.lastLat === "number" && typeof status.lastLng === "number") {
      const next: GpsSnapshot = {
        lat: status.lastLat,
        lng: status.lastLng,
        accuracyMeters:
          typeof status.lastAccuracy === "number" ? Math.round(status.lastAccuracy) : null,
        capturedAt: status.lastCapturedAt ?? new Date().toISOString(),
        source: "capacitor-android",
        mode: "background-service",
      };
      setSnapshot(next);
      latestSnapshotRef.current = next;
    }
    if (status.lastError) {
      setSyncState(status.queuedCount > 0 ? "queued" : "error");
      setSyncMessage(status.lastError);
    } else if (status.queuedCount > 0) {
      setSyncState("queued");
      setSyncMessage(`${status.queuedCount} point(s) queued natively for upload.`);
    } else if (status.lastUploadedAt) {
      setSyncState("synced");
      setSyncMessage("Synced natively to Admin Journey.");
    }
  }, []);

  useEffect(() => {
    setIsNative(isNativeCapacitor());
    setIsAndroid(isAndroidNative());
    try {
      const saved = window.localStorage.getItem(GPS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GpsSnapshot;
        if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
          setSnapshot(parsed);
          latestSnapshotRef.current = parsed;
        }
      }
    } catch {
      // Ignore invalid saved snapshot.
    }
    if (isAndroidNative()) {
      const session = getStoredSession();
      if (session?.accessToken) {
        void updateNativeLocationToken(session.accessToken);
      }
      void getNativeLocationStatus().then(applyNativeStatus);
    }
  }, [applyNativeStatus]);

  const persistAndSync = useCallback(async (next: GpsSnapshot, force = false) => {
    setSnapshot(next);
    latestSnapshotRef.current = next;
    try {
      window.localStorage.setItem(GPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues.
    }

    const now = Date.now();
    // Throttle continuous watcher bursts to 6 points/min (once every 10 seconds).
    if (
      !force &&
      lastSavedAtRef.current > 0 &&
      now - lastSavedAtRef.current < SAVE_INTERVAL_MS - 500
    ) {
      return;
    }
    lastSavedAtRef.current = now;

    const handler = onPointCapturedRef.current;
    if (!handler) return;

    setSyncState("syncing");
    try {
      const res = await handler(next);
      setSyncState(res.state);
      setSyncMessage(res.message ?? null);
    } catch {
      setSyncState("error");
      setSyncMessage("Could not sync GPS point to server.");
    }
  }, []);

  // Heartbeat: guarantees 6 saves/minute (360/hour) while JS tracking is active (non-native path).
  useEffect(() => {
    if (isAndroid) return;
    if (!watchId && !bgWatcherId) return;
    const interval = setInterval(() => {
      const last = latestSnapshotRef.current;
      if (!last) return;
      const elapsed = Date.now() - lastSavedAtRef.current;
      if (elapsed >= SAVE_INTERVAL_MS - 500) {
        void persistAndSync(
          {
            ...last,
            capturedAt: new Date().toISOString(),
            mode: bgWatcherId ? "background-service" : "foreground-watch",
          },
          true,
        );
      }
    }, SAVE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isAndroid, watchId, bgWatcherId, persistAndSync]);

  // Poll real native Android service status while mounted.
  useEffect(() => {
    if (!isAndroid) return;
    const timer = setInterval(() => {
      void getNativeLocationStatus().then(applyNativeStatus);
    }, 5_000);
    return () => clearInterval(timer);
  }, [isAndroid, applyNativeStatus]);

  const captureOnce = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await captureOneShotGps();
    setBusy(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }
    await persistAndSync(res.snapshot, true);
  }, [busy, persistAndSync]);

  const toggleForegroundWatch = useCallback(async () => {
    if (startingWatch) return;
    setError(null);

    if (watchIdRef.current) {
      const currentId = watchIdRef.current;
      watchIdRef.current = null;
      setWatchId(null);
      await stopForegroundGpsWatch(currentId);
      return;
    }

    setStartingWatch(true);
    const res = await startForegroundGpsWatch((update) => {
      if (!update.ok) {
        setError(update.message);
        return;
      }
      setError(null);
      void persistAndSync(update.snapshot);
    });
    setStartingWatch(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    watchIdRef.current = res.watchId;
    setWatchId(res.watchId);
  }, [startingWatch, persistAndSync]);

  const toggleBackgroundTracking = useCallback(async () => {
    if (startingBg) return;
    setError(null);

    if (isAndroidNative()) {
      if (bgWatcherIdRef.current) {
        const stopped = await stopNativeLocationService();
        bgWatcherIdRef.current = null;
        setBgWatcherId(null);
        setBgTrackingFlag(false);
        applyNativeStatus(stopped);
        return;
      }

      const session = getStoredSession();
      if (!session?.accessToken) {
        setError("Please sign in again before starting background GPS tracking.");
        return;
      }

      setStartingBg(true);
      const res = await startNativeLocationService({
        apiBaseUrl: publicEnv.apiBaseUrl,
        accessToken: session.accessToken,
        intervalMs: SAVE_INTERVAL_MS,
        notificationTitle: "Brivet Duty Tracking Active",
        notificationText: "Recording work-hours GPS location in the background.",
      });
      setStartingBg(false);

      if (!res.ok) {
        setError(res.message);
        return;
      }

      applyNativeStatus(res.status);
      return;
    }

    if (bgWatcherIdRef.current) {
      const currentId = bgWatcherIdRef.current;
      bgWatcherIdRef.current = null;
      setBgWatcherId(null);
      setBgTrackingFlag(false);
      await stopBackgroundGpsTracking(currentId);
      return;
    }

    setStartingBg(true);
    const res = await startBackgroundGpsTracking((update) => {
      if (!update.ok) {
        setError(update.message);
        return;
      }
      setError(null);
      void persistAndSync(update.snapshot);
    });
    setStartingBg(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    bgWatcherIdRef.current = res.watcherId;
    setBgWatcherId(res.watcherId);
    setBgTrackingFlag(true);

    // Capture an immediate first fix so the live map updates right away instead of waiting.
    void captureOneShotGps().then((first) => {
      if (first.ok && bgWatcherIdRef.current) {
        void persistAndSync({ ...first.snapshot, mode: "background-service" }, true);
      }
    });
  }, [applyNativeStatus, startingBg, persistAndSync]);

  // Auto-resume native background tracking if Android reloaded the WebView while tracking was on.
  // On Android, LocationTrackingService runs natively as START_STICKY, so just sync its status.
  useEffect(() => {
    if (!isNativeCapacitor()) return;
    if (isAndroidNative()) {
      void getNativeLocationStatus().then(applyNativeStatus);
      return;
    }
    if (bgWatcherIdRef.current || !getBgTrackingFlag()) return;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const maxAttempts = 6;

    const attemptResume = async (attempt: number) => {
      if (cancelled || bgWatcherIdRef.current) return;
      const res = await startBackgroundGpsTracking((update) => {
        if (!update.ok) {
          setError(update.message);
          return;
        }
        setError(null);
        void persistAndSync(update.snapshot);
      });
      if (cancelled) {
        if (res.ok) void stopBackgroundGpsTracking(res.watcherId);
        return;
      }
      if (res.ok) {
        bgWatcherIdRef.current = res.watcherId;
        setBgWatcherId(res.watcherId);
        void captureOneShotGps().then((first) => {
          if (first.ok && bgWatcherIdRef.current) {
            void persistAndSync({ ...first.snapshot, mode: "background-service" }, true);
          }
        });
        return;
      }
      if (attempt < maxAttempts && res.message.toLowerCase().includes("service not running")) {
        retryTimer = setTimeout(() => {
          void attemptResume(attempt + 1);
        }, 1000);
        return;
      }
      setError(res.message);
    };

    void attemptResume(1);

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [applyNativeStatus, persistAndSync]);

  // Sync an immediate point & flush native queue whenever the app returns from background.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (isAndroidNative()) {
        const session = getStoredSession();
        if (session?.accessToken) {
          void updateNativeLocationToken(session.accessToken);
        }
        void flushNativeLocationQueue().then(applyNativeStatus);
        return;
      }
      if (!bgWatcherIdRef.current && !watchIdRef.current) return;
      void captureOneShotGps().then((res) => {
        if (res.ok) {
          void persistAndSync(
            {
              ...res.snapshot,
              mode: bgWatcherIdRef.current ? "background-service" : "foreground-watch",
            },
            true,
          );
        }
      });
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [applyNativeStatus, persistAndSync]);

  const requestBatteryExemption = useCallback(async () => {
    const status = await requestNativeBatteryExemption();
    applyNativeStatus(status);
  }, [applyNativeStatus]);

  const flushNativeQueue = useCallback(async () => {
    const status = await flushNativeLocationQueue();
    applyNativeStatus(status);
  }, [applyNativeStatus]);

  const openLocationSettings = useCallback(async () => {
    if (isAndroidNative()) {
      await openNativeAppSettings();
      return;
    }
    await openDeviceLocationSettings();
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<GpsTrackerContextValue>(
    () => ({
      snapshot,
      watchId,
      bgWatcherId,
      busy,
      startingWatch,
      startingBg,
      error,
      isNative,
      isAndroid,
      nativeStatus,
      syncState,
      syncMessage,
      isTrackingActive: Boolean(watchId || bgWatcherId || nativeStatus?.running),
      captureOnce,
      toggleForegroundWatch,
      toggleBackgroundTracking,
      requestBatteryExemption,
      flushNativeQueue,
      openLocationSettings,
      clearError,
    }),
    [
      snapshot,
      watchId,
      bgWatcherId,
      busy,
      startingWatch,
      startingBg,
      error,
      isNative,
      isAndroid,
      nativeStatus,
      syncState,
      syncMessage,
      captureOnce,
      toggleForegroundWatch,
      toggleBackgroundTracking,
      requestBatteryExemption,
      flushNativeQueue,
      openLocationSettings,
      clearError,
    ],
  );

  return <GpsTrackerContext.Provider value={value}>{children}</GpsTrackerContext.Provider>;
}

export function useGpsTracker() {
  const ctx = useContext(GpsTrackerContext);
  if (!ctx) {
    throw new Error("useGpsTracker must be used inside GpsProvider.");
  }
  return ctx;
}
