"use client";

import { AlertTriangle, Crosshair, ExternalLink, MapPin, Shield, Square } from "lucide-react";
import { useGpsTracker } from "@/components/gps-provider";
import { StatusBadge } from "@/components/status-badge";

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
  const {
    snapshot,
    watchId,
    bgWatcherId,
    busy,
    startingWatch,
    startingBg,
    error,
    isNative,
    syncState,
    syncMessage,
    isTrackingActive,
    captureOnce,
    toggleForegroundWatch,
    toggleBackgroundTracking,
    openLocationSettings,
  } = useGpsTracker();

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
            Source: <strong>{isNative ? "Capacitor Android" : "Browser PWA"}</strong> · Stays active
            across tab switches and syncs to Admin Journey.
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
              onClick={() => void openLocationSettings()}
              className="font-semibold underline"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {snapshot ? (
        <div className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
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
          {syncState !== "idle" && (
            <p
              className={`text-[11px] font-medium ${
                syncState === "synced"
                  ? "text-teal-700"
                  : syncState === "queued"
                    ? "text-amber-700"
                    : syncState === "error"
                      ? "text-red-700"
                      : "text-slate-500"
              }`}
            >
              {syncState === "syncing"
                ? "Syncing point to Admin Journey..."
                : syncMessage ||
                  (syncState === "synced"
                    ? "Synced to Admin Journey"
                    : syncState === "queued"
                      ? "Queued offline for sync"
                      : "Sync failed")}
            </p>
          )}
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
          onClick={() => void captureOnce()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
        >
          <Crosshair className="h-4 w-4" />
          {busy ? "Reading GPS..." : "Capture GPS"}
        </button>

        <button
          type="button"
          disabled={startingWatch}
          onClick={() => void toggleForegroundWatch()}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold transition disabled:opacity-60 ${
            watchId
              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              : "border-slate-300 bg-white text-[#0f1f38] hover:bg-slate-50"
          }`}
        >
          {startingWatch ? (
            <>Starting...</>
          ) : watchId ? (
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
        disabled={startingBg}
        onClick={() => void toggleBackgroundTracking()}
        className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition disabled:opacity-60 ${
          bgWatcherId
            ? "bg-[#dc2626] text-white hover:bg-red-700"
            : isNative
              ? "bg-[#0f1f38] text-white hover:bg-slate-800"
              : "border border-dashed border-slate-300 bg-slate-50 text-slate-600"
        }`}
      >
        <Shield className="h-4 w-4" />
        {startingBg
          ? "Starting background service..."
          : bgWatcherId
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
