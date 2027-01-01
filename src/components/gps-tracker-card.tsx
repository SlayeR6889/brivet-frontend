"use client";

import { AlertTriangle, Crosshair, ExternalLink, MapPin, Shield, Square } from "lucide-react";
import { useGpsTracker } from "@/components/gps-provider";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
    isAndroid,
    nativeStatus,
    syncState,
    syncMessage,
    isTrackingActive,
    captureOnce,
    toggleForegroundWatch,
    toggleBackgroundTracking,
    requestBatteryExemption,
    flushNativeQueue,
    openLocationSettings,
  } = useGpsTracker();

  const mapsUrl = snapshot
    ? `https://www.openstreetmap.org/?mlat=${snapshot.lat}&mlon=${snapshot.lng}#map=16/${snapshot.lat}/${snapshot.lng}`
    : null;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0 pb-4">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-sm">
            <MapPin className="h-4 w-4 text-zinc-600" aria-hidden="true" />
            GPS Location
          </CardTitle>
          <CardDescription className="text-xs">
            Source:{" "}
            <span className="font-medium text-foreground">
              {isNative ? "Capacitor Android" : "Browser PWA"}
            </span>{" "}
            · Stays active across tab switches.
          </CardDescription>
        </div>
        <StatusBadge status={isTrackingActive ? "Live GPS" : snapshot ? "Synced" : "Off Duty"} />
      </CardHeader>

      <CardContent className="space-y-3">
        {error && (
          <div className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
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
          <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {snapshot.lat.toFixed(6)}, {snapshot.lng.toFixed(6)}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {snapshot.accuracyMeters !== null
                  ? `±${snapshot.accuracyMeters} m`
                  : "Accuracy n/a"}
                {snapshot.simulated ? " · Simulated" : ""}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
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
                  className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
                >
                  View map <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            {syncState !== "idle" && (
              <p
                className={`text-[11px] font-medium ${
                  syncState === "synced"
                    ? "text-emerald-700"
                    : syncState === "queued"
                      ? "text-amber-700"
                      : syncState === "error"
                        ? "text-red-700"
                        : "text-muted-foreground"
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
          <div className="rounded-lg border border-dashed bg-muted/30 px-3 py-3 text-xs text-muted-foreground">
            No GPS reading captured yet. Tap{" "}
            <span className="font-medium text-foreground">Capture GPS</span> to request permission
            and record a real coordinate.
          </div>
        )}

        {isAndroid && nativeStatus && (
          <div className="space-y-2 rounded-lg border border-[#DFE7EF] bg-[#F7F9FC] p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#142E43]">
                Native service: {nativeStatus.running ? "Active" : "Stopped"}
              </span>
              <span className="font-medium text-[#53697D] tabular-nums">
                Queued: {nativeStatus.queuedCount}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#53697D]">
              <span>
                Last fix:{" "}
                {nativeStatus.lastCapturedAt ? formatClock(nativeStatus.lastCapturedAt) : "—"}
              </span>
              <span>
                Last upload:{" "}
                {nativeStatus.lastUploadedAt ? formatClock(nativeStatus.lastUploadedAt) : "—"}
              </span>
            </div>
            {nativeStatus.queuedCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void flushNativeQueue()}
                className="min-h-[40px] w-full text-xs"
              >
                Flush {nativeStatus.queuedCount} queued point(s)
              </Button>
            )}
            {!nativeStatus.hasBackgroundPermission && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#F7D7B5] bg-[#FEF3E7] px-2.5 py-2 text-[11px] text-[#B86214]">
                <span>
                  Set Location permission to <strong>Allow all the time</strong> for screen-off
                  tracking.
                </span>
                <button
                  type="button"
                  onClick={() => void openLocationSettings()}
                  className="cursor-pointer font-semibold underline"
                >
                  Open App Settings
                </button>
              </div>
            )}
            {!nativeStatus.batteryOptimizationIgnored && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void requestBatteryExemption()}
                className="min-h-[44px] w-full border-[#F7D7B5] bg-white text-xs text-[#B86214] hover:bg-[#FEF3E7]"
              >
                Disable Battery Optimization (Unrestricted)
              </Button>
            )}
          </div>
        )}

        <div className={`grid gap-2 ${isAndroid ? "" : "sm:grid-cols-2"}`}>
          <Button
            type="button"
            disabled={busy}
            onClick={() => void captureOnce()}
            className="min-h-[44px] w-full"
          >
            <Crosshair />
            {busy ? "Reading GPS..." : "Capture GPS"}
          </Button>

          {!isAndroid && (
            <Button
              type="button"
              variant={watchId ? "destructive" : "outline"}
              disabled={startingWatch}
              onClick={() => void toggleForegroundWatch()}
              className="min-h-[44px] w-full"
            >
              {startingWatch ? (
                "Starting..."
              ) : watchId ? (
                <>
                  <Square /> Stop Watch
                </>
              ) : (
                <>
                  <MapPin /> Foreground Watch
                </>
              )}
            </Button>
          )}
        </div>

        <Button
          type="button"
          variant={bgWatcherId ? "destructive" : isNative ? "default" : "outline"}
          disabled={startingBg}
          onClick={() => void toggleBackgroundTracking()}
          className={`min-h-[44px] w-full ${!isNative && !bgWatcherId ? "border-dashed text-muted-foreground" : ""}`}
        >
          <Shield />
          {startingBg
            ? "Starting background service..."
            : bgWatcherId
              ? "Stop Background Tracking"
              : isNative
                ? "Start Background Tracking"
                : "Background Tracking (Android APK)"}
        </Button>

        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Background tracking shows a persistent &ldquo;Brivet Duty Tracking Active&rdquo;
          notification and requires Location set to <em>Allow all the time</em>. Disable battery
          optimization on Xiaomi, Vivo, Oppo, or Samsung devices for uninterrupted updates.
        </p>
      </CardContent>
    </Card>
  );
}
