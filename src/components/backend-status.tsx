"use client";

import { Activity, CheckCircle2, RefreshCw, ServerOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getBackendHealth, getBackendMeta, type HealthPayload, type MetaPayload } from "@/lib/api";
import { publicEnv } from "@/lib/env";

type StatusState =
  | { kind: "loading" }
  | {
      kind: "online";
      health: HealthPayload;
      meta: MetaPayload | null;
      requestId: string;
      latencyMs: number;
    }
  | { kind: "offline"; message: string; latencyMs: number };

const FEATURE_LABELS: Record<keyof MetaPayload["features"], string> = {
  attendance: "Attendance check-in/out",
  manualVisits: "Manual visit records",
  orderEntry: "Order entry",
  gpsCheckIn: "GPS check-in (Business+)",
  visitPhotos: "Visit photos (Business+)",
  backgroundTracking: "Background live GPS (Advanced)",
};

export function BackendStatus() {
  const [state, setState] = useState<StatusState>({ kind: "loading" });

  const checkConnection = useCallback(async () => {
    setState({ kind: "loading" });
    const [healthResult, metaResult] = await Promise.all([getBackendHealth(), getBackendMeta()]);

    if (!healthResult.ok) {
      setState({
        kind: "offline",
        message: healthResult.message,
        latencyMs: healthResult.latencyMs,
      });
      return;
    }

    setState({
      kind: "online",
      health: healthResult.data,
      meta: metaResult.ok ? metaResult.data : null,
      requestId: healthResult.requestId,
      latencyMs: healthResult.latencyMs,
    });
  }, []);

  useEffect(() => {
    void checkConnection();
  }, [checkConnection]);

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="h-4 w-4 text-zinc-600" aria-hidden="true" />
            Backend Connection
          </CardTitle>
          <CardDescription>
            Endpoint:{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
              {publicEnv.apiBaseUrl}/api/v1/health
            </code>
          </CardDescription>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void checkConnection()}
          disabled={state.kind === "loading"}
        >
          <RefreshCw
            className={state.kind === "loading" ? "animate-spin" : ""}
            aria-hidden="true"
          />
          Recheck
        </Button>
      </CardHeader>

      <CardContent>
        {state.kind === "loading" && (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-zinc-400" aria-hidden="true" />
            Checking backend health...
          </div>
        )}

        {state.kind === "offline" && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <ServerOff className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Offline / Unreachable ({state.latencyMs} ms)</p>
              <p className="mt-0.5 text-red-700">{state.message}</p>
            </div>
          </div>
        )}

        {state.kind === "online" && (
          <div className="space-y-4">
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
            >
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Connected ({state.health.status})</span>
              </div>
              <Badge variant="outline" className="border-emerald-200 bg-white text-emerald-800">
                Tier: {state.health.tier} · {state.latencyMs} ms
              </Badge>
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5">
                <dt className="text-xs font-medium text-muted-foreground">Service</dt>
                <dd className="mt-0.5 font-medium text-foreground">{state.health.service}</dd>
              </div>
              <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5">
                <dt className="text-xs font-medium text-muted-foreground">Uptime</dt>
                <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                  {state.health.uptimeSeconds}s
                </dd>
              </div>
              <div className="rounded-lg border bg-muted/30 px-3.5 py-2.5">
                <dt className="text-xs font-medium text-muted-foreground">Request ID</dt>
                <dd className="mt-0.5 truncate font-mono text-xs text-foreground">
                  {state.requestId}
                </dd>
              </div>
            </dl>

            {state.meta && (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-muted-foreground">
                  Tier Feature Flags ({state.meta.apiVersion})
                </h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {(
                    Object.entries(state.meta.features) as Array<
                      [keyof MetaPayload["features"], boolean]
                    >
                  ).map(([key, enabled]) => (
                    <li
                      key={key}
                      className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                    >
                      <span className="text-foreground">{FEATURE_LABELS[key]}</span>
                      <Badge variant={enabled ? "info" : "secondary"}>
                        {enabled ? "Enabled" : "Gated"}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
