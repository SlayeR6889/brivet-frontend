"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Crosshair, ExternalLink, MapPin, Shield, Square } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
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

const GPS_STORAGE_KEY = "brivet_last_gps_snapshot_v1";

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function GpsTrackerCard() {
  const [snapshot, setSnapshot] = useState<GpsSnapshot | null>(null);
  const [watchId, setWatchId] = useState<string | null>(null);
  const [bgWatcherId, setBgWatcherId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isNative, setIsNative] = useState(false);
  const activeWatchRef = useRef<string | null>(null);
  const activeBgRef = useRef<string | null>(null);

  useEffect(() => {
    setIsNative(isNativeCapacitor());
    try {
      const saved = window.localStorage.getItem(GPS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GpsSnapshot;
        if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
          setSnapshot(parsed);
        }
      }
    } catch {
      // Ignore invalid saved snapshot.
    }

    return () => {
      if (activeWatchRef.current) {
        void stopForegroundGpsWatch(activeWatchRef.current);
      }
      if (activeBgRef.current) {
        void stopBackgroundGpsTracking(activeBgRef.current);
      }
    };
  }, []);

  const persistSnapshot = (next: GpsSnapshot) => {
    setSnapshot(next);
    try {
      window.localStorage.setItem(GPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues.
    }
  };

  const handleOneShot = async () => {
    setBusy(true);
    setError(null);
    const res = await captureOneShotGps();
    setBusy(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }
    persistSnapshot(res.snapshot);
  };

  const handleToggleWatch = async () => {
    setError(null);
    if (watchId) {
      await stopForegroundGpsWatch(watchId);
      activeWatchRef.current = null;
      setWatchId(null);
      return;
    }

    const res = await startForegroundGpsWatch((update) => {
      if (!update.ok) {
        setError(update.message);
        return;
      }
      setError(null);
      persistSnapshot(update.snapshot);
    });

    if (!res.ok) {
      setError(res.message);
      return;
    }
    activeWatchRef.current = res.watchId;
    setWatchId(res.watchId);
  };

  const handleToggleBackground = async () => {
    setError(null);
    if (bgWatcherId) {
      await stopBackgroundGpsTracking(bgWatcherId);
      activeBgRef.current = null;
      setBgWatcherId(null);
      return;
    }

    const res = await startBackgroundGpsTracking((update) => {
      if (!update.ok) {
        setError(update.message);
        return;
      }
      setError(null);
      persistSnapshot(update.snapshot);
    });

    if (!res.ok) {
      setError(res.message);
      return;
    }
    activeBgRef.current = res.watcherId;
    setBgWatcherId(res.watcherId);
  };

  const isTrackingActive = Boolean(watchId || bgWatcherId);

  const mapsUrl = snapshot
    ? `https://www.openstreetmap.org/?mlat=${snapshot.lat}&mlon=${snapshot.lng}#map=16/${snapshot.lat}/${snapshot.lng}`
    : null;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#2563eb]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0f1f38]">GPS Location (Capacitor + PWA)</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Source: <strong>{isNative ? "Capacitor Android" : "Browser PWA"}</strong> · Stored
            locally on this device for demo preview.
          </p>
        </div>
        <StatusBadge status={isTrackingActive ? "On Duty" : snapshot ? "Synced" : "Draft"} />
      </div>

      {error && (
        <div className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {isNative && (
            <button
              type="button"
              onClick={() => void openDeviceLocationSettings()}
              className="font-semibold underline"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {snapshot ? (
        <div className="space-y-1 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-semibold text-[#0f1f38]">
              {snapshot.lat.toFixed(6)}, {snapshot.lng.toFixed(6)}
            </span>
            <span className="text-slate-500">
              {snapshot.accuracyMeters !== null ? `±${snapshot.accuracyMeters} m` : "Accuracy n/a"}
              {snapshot.simulated ? " · Simulated" : ""}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
            <span>
              {bgWatcherId
                ? "Live (background service)"
                : watchId
                  ? "Live (foreground)"
                  : "Last known"}{" "}
              · {formatClock(snapshot.capturedAt)}
            </span>
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#2563eb] hover:underline"
              >
                View map <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      ) : (
        <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
          No GPS reading captured yet. Tap <strong>Capture GPS</strong> to request permission and
          record a real reading.
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleOneShot()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
        >
          <Crosshair className="h-4 w-4" />
          {busy ? "Reading GPS..." : "Capture GPS"}
        </button>

        <button
          type="button"
          onClick={() => void handleToggleWatch()}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${
            watchId
              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              : "border-slate-300 bg-white text-[#0f1f38] hover:bg-slate-50"
          }`}
        >
          {watchId ? (
            <>
              <Square className="h-3.5 w-3.5" /> Stop Foreground Watch
            </>
          ) : (
            <>
              <MapPin className="h-4 w-4" /> Start Foreground Watch
            </>
          )}
        </button>
      </div>

      <button
        type="button"
        onClick={() => void handleToggleBackground()}
        className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition ${
          bgWatcherId
            ? "bg-[#dc2626] text-white hover:bg-red-700"
            : isNative
              ? "bg-[#0f1f38] text-white hover:bg-slate-800"
              : "border border-dashed border-slate-300 bg-slate-50 text-slate-600"
        }`}
      >
        <Shield className="h-4 w-4" />
        {bgWatcherId
          ? "Stop Background Tracking"
          : isNative
            ? "Start Background Tracking (Android Service)"
            : "Background Tracking (Requires Android APK)"}
      </button>

      <p className="text-[11px] leading-relaxed text-slate-500">
        <strong>Android tracking note:</strong> Background tracking uses a persistent Android
        &ldquo;Brivet Duty Tracking Active&rdquo; notification and requires location permission set
        to <em>Allow all the time</em>. Aggressive battery savers (Xiaomi, Vivo, Oppo, Samsung) may
        still pause updates unless battery optimization is disabled for Brivet.
      </p>
    </div>
  );
}
