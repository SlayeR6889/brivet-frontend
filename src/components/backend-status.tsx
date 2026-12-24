"use client";

import { Activity, CheckCircle2, RefreshCw, ServerOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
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
    <section
      aria-labelledby="backend-status-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-brand-blue" aria-hidden="true" />
            <h2 id="backend-status-heading" className="text-lg font-semibold text-brand-navy">
              Backend Connection
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Endpoint:{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
              {publicEnv.apiBaseUrl}/api/v1/health
            </code>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void checkConnection()}
          disabled={state.kind === "loading"}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-brand-navy transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${state.kind === "loading" ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Recheck
        </button>
      </div>

      <div className="mt-5">
        {state.kind === "loading" && (
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" aria-hidden="true" />
            Checking backend health...
          </div>
        )}

        {state.kind === "offline" && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <ServerOff
              className="mt-0.5 h-5 w-5 shrink-0 text-status-rejected"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Offline / Unreachable ({state.latencyMs} ms)</p>
              <p className="mt-0.5 text-red-800">{state.message}</p>
            </div>
          </div>
        )}

        {state.kind === "online" && (
          <div className="space-y-4">
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950"
            >
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-5 w-5 text-status-approved" aria-hidden="true" />
                <span>Connected ({state.health.status})</span>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-teal-900 ring-1 ring-teal-200">
                Tier: {state.health.tier} · {state.latencyMs} ms
              </span>
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Service
                </dt>
                <dd className="mt-0.5 font-medium text-brand-navy">{state.health.service}</dd>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Uptime
                </dt>
                <dd className="mt-0.5 font-medium text-brand-navy">
                  {state.health.uptimeSeconds}s
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Request ID
                </dt>
                <dd className="mt-0.5 truncate font-mono text-xs text-brand-navy">
                  {state.requestId}
                </dd>
              </div>
            </dl>

            {state.meta && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Tier Feature Flags ({state.meta.apiVersion})
                </h3>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {(
                    Object.entries(state.meta.features) as Array<
                      [keyof MetaPayload["features"], boolean]
                    >
                  ).map(([key, enabled]) => (
                    <li
                      key={key}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                      <span className="text-slate-700">{FEATURE_LABELS[key]}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          enabled
                            ? "bg-blue-50 text-status-synced ring-1 ring-blue-200"
                            : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"
                        }`}
                      >
                        {enabled ? "Enabled" : "Gated"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
