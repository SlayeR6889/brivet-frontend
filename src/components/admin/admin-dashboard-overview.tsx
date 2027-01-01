"use client";

import { useMemo } from "react";
import {
  ArrowRight,
  Check,
  ClipboardList,
  Clock3,
  Route,
  ShoppingCart,
  Users,
  X,
} from "lucide-react";
import { formatDateTime, formatInr, formatTime, todayLocalDate } from "@/components/admin/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DemoState } from "@/lib/demo-api";

export type AdminSectionTab =
  | "dashboard"
  | "journey"
  | "team"
  | "attendance"
  | "visits"
  | "orders"
  | "reports"
  | "distributors"
  | "settings";

interface AdminDashboardOverviewProps {
  demoState: DemoState;
  onNavigate: (tab: AdminSectionTab) => void;
  onReviewOrder: (orderId: string, status: "Approved" | "Rejected") => Promise<void>;
}

export function AdminDashboardOverview({
  demoState,
  onNavigate,
  onReviewOrder,
}: AdminDashboardOverviewProps) {
  const today = useMemo(() => todayLocalDate(), []);

  const stats = useMemo(() => {
    const activeEmployees = demoState.users.filter(
      (u) => u.role === "employee" && u.status === "Active",
    );
    const todayOpenShifts = demoState.attendance.filter(
      (a) => a.date === today && a.checkOutAt === null,
    );
    const staleOpenShifts = demoState.attendance.filter(
      (a) => a.date !== today && a.checkOutAt === null,
    );
    const todayVisits = demoState.visits.filter((v) => v.visitedAt.startsWith(today));

    const pendingOrders = demoState.orders.filter((o) => o.status === "Pending");
    const approvedOrders = demoState.orders.filter((o) => o.status === "Approved");
    const rejectedOrders = demoState.orders.filter((o) => o.status === "Rejected");

    const totalOrderValue = demoState.orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const approvedValue = approvedOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const pendingValue = pendingOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const rejectedValue = rejectedOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    const trackedEmployees = new Set(demoState.locations.map((l) => l.userId)).size;
    const latestLocation = demoState.locations[demoState.locations.length - 1] ?? null;

    return {
      activeEmployeeCount: activeEmployees.length,
      todayOpenShifts,
      staleOpenShiftCount: staleOpenShifts.length,
      todayVisitsCount: todayVisits.length,
      totalVisitsCount: demoState.visits.length,
      pendingOrders,
      approvedCount: approvedOrders.length,
      rejectedCount: rejectedOrders.length,
      totalOrderValue,
      approvedValue,
      pendingValue,
      rejectedValue,
      trackedEmployees,
      latestLocation,
    };
  }, [demoState, today]);

  const totalOrderCount = Math.max(1, demoState.orders.length);

  return (
    <div className="space-y-5">
      {/* Figma KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          className="cursor-pointer transition-colors hover:border-[#F28C28]/60"
          onClick={() => onNavigate("team")}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-medium text-[#53697D]">
              Active employees
            </CardDescription>
            <Users className="h-4 w-4 text-[#53697D]" />
          </CardHeader>
          <CardContent>
            <div className="font-[family-name:var(--font-manrope)] text-3xl font-bold tracking-tight text-[#142E43] tabular-nums">
              {stats.activeEmployeeCount}
            </div>
            <p className="mt-1 text-xs text-[#53697D]">
              Across {demoState.users.length} total accounts
            </p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer transition-colors hover:border-[#279B70]/60"
          onClick={() => onNavigate("attendance")}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-medium text-[#53697D]">
              On duty today
            </CardDescription>
            <Clock3 className="h-4 w-4 text-[#279B70]" />
          </CardHeader>
          <CardContent>
            <div className="font-[family-name:var(--font-manrope)] text-3xl font-bold tracking-tight text-[#279B70] tabular-nums">
              {stats.todayOpenShifts.length}
            </div>
            <p className="mt-1 text-xs text-[#53697D]">
              {stats.staleOpenShiftCount > 0
                ? `${stats.staleOpenShiftCount} older shift(s) unclosed`
                : "Open shifts for today"}
            </p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer transition-colors hover:border-[#F28C28]/60"
          onClick={() => onNavigate("visits")}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-medium text-[#53697D]">
              Clinic visits
            </CardDescription>
            <ClipboardList className="h-4 w-4 text-[#53697D]" />
          </CardHeader>
          <CardContent>
            <div className="font-[family-name:var(--font-manrope)] text-3xl font-bold tracking-tight text-[#142E43] tabular-nums">
              {stats.totalVisitsCount}
            </div>
            <p className="mt-1 text-xs text-[#53697D]">{stats.todayVisitsCount} submitted today</p>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer transition-colors hover:border-[#F28C28]/60"
          onClick={() => onNavigate("orders")}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription className="text-xs font-medium text-[#53697D]">
              Total order value
            </CardDescription>
            <ShoppingCart className="h-4 w-4 text-[#F28C28]" />
          </CardHeader>
          <CardContent>
            <div className="font-[family-name:var(--font-manrope)] text-3xl font-bold tracking-tight text-[#142E43] tabular-nums">
              {formatInr(stats.totalOrderValue)}
            </div>
            <p className="mt-1 text-xs font-medium text-[#B86214]">
              {stats.pendingOrders.length} pending review
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Master-Detail Hero Row */}
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[#DFE7EF] pb-4">
            <div>
              <CardTitle className="text-base">Order management</CardTitle>
              <CardDescription className="text-xs">
                Breakdown across {demoState.orders.length} submitted field order(s).
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => onNavigate("orders")}>
              View all <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#EEF3F8]">
              <div
                className="bg-[#279B70] transition-all"
                style={{ width: `${(stats.approvedCount / totalOrderCount) * 100}%` }}
              />
              <div
                className="bg-[#F28C28] transition-all"
                style={{ width: `${(stats.pendingOrders.length / totalOrderCount) * 100}%` }}
              />
              <div
                className="bg-[#C03535] transition-all"
                style={{ width: `${(stats.rejectedCount / totalOrderCount) * 100}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-[12px] border border-[#BEE5D6] bg-[#E9F7F1] p-3.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#1E7E5A]">
                  <span className="h-2 w-2 rounded-full bg-[#279B70]" />
                  Approved
                </div>
                <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                  {stats.approvedCount}
                </p>
                <p className="text-[#53697D] tabular-nums">{formatInr(stats.approvedValue)}</p>
              </div>
              <div className="rounded-[12px] border border-[#F7D7B5] bg-[#FEF3E7] p-3.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#B86214]">
                  <span className="h-2 w-2 rounded-full bg-[#F28C28]" />
                  Pending
                </div>
                <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                  {stats.pendingOrders.length}
                </p>
                <p className="text-[#53697D] tabular-nums">{formatInr(stats.pendingValue)}</p>
              </div>
              <div className="rounded-[12px] border border-[#F7CFCF] bg-[#FEEFEF] p-3.5">
                <div className="flex items-center gap-1.5 font-semibold text-[#C03535]">
                  <span className="h-2 w-2 rounded-full bg-[#C03535]" />
                  Rejected
                </div>
                <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                  {stats.rejectedCount}
                </p>
                <p className="text-[#53697D] tabular-nums">{formatInr(stats.rejectedValue)}</p>
              </div>
            </div>

            {stats.pendingOrders.length > 0 && (
              <div className="space-y-2 border-t border-[#DFE7EF] pt-4">
                <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                  Needs your review ({stats.pendingOrders.length})
                </p>
                <div className="divide-y divide-[#DFE7EF] rounded-[12px] border border-[#DFE7EF]">
                  {stats.pendingOrders.slice(0, 4).map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#142E43]">
                          {order.orderNumber} · {order.outletName}
                        </p>
                        <p className="text-xs text-[#53697D]">
                          {order.userName} · {formatInr(order.totalAmount)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void onReviewOrder(order.id, "Approved")}
                          className="h-8 bg-[#279B70] px-2.5 text-xs hover:bg-[#1E7E5A]"
                        >
                          <Check className="h-3 w-3" /> Approve
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void onReviewOrder(order.id, "Rejected")}
                          className="h-8 border-[#F7CFCF] px-2.5 text-xs text-[#C03535] hover:bg-[#FEEFEF]"
                        >
                          <X className="h-3 w-3" /> Reject
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Tracking Snapshot Inspector */}
        <Card>
          <CardHeader className="border-b border-[#DFE7EF] pb-4">
            <CardTitle className="text-base">Tracking snapshot</CardTitle>
            <CardDescription className="text-xs">Live GPS sync overview for today.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="divide-y divide-[#DFE7EF] text-xs">
              <div className="flex items-center justify-between py-2 first:pt-0">
                <span className="text-[#53697D]">On duty today</span>
                <span className="font-semibold text-[#279B70] tabular-nums">
                  {stats.todayOpenShifts.length} rep(s)
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#53697D]">Tracked employees</span>
                <span className="font-semibold text-[#142E43] tabular-nums">
                  {stats.trackedEmployees}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#53697D]">Saved GPS pins</span>
                <span className="font-semibold text-[#142E43] tabular-nums">
                  {demoState.locations.length}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 last:pb-0">
                <span className="text-[#53697D]">Latest sync</span>
                <span className="font-semibold text-[#142E43] tabular-nums">
                  {stats.latestLocation ? formatTime(stats.latestLocation.capturedAt) : "—"}
                </span>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#BEE5D6] bg-[#E9F7F1] p-3.5 text-xs">
              <p className="font-semibold text-[#1E7E5A]">Active shift check-ins</p>
              {stats.todayOpenShifts.length === 0 ? (
                <p className="mt-1 text-[#53697D]">No reps clocked in for today yet.</p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {stats.todayOpenShifts.slice(0, 3).map((shift) => (
                    <div key={shift.id} className="flex items-center justify-between">
                      <span className="font-medium text-[#142E43]">{shift.userName}</span>
                      <span className="text-[#1E7E5A] tabular-nums">
                        {formatTime(shift.checkInAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button type="button" className="w-full" onClick={() => onNavigate("journey")}>
              <Route /> Open GPS tracking
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity Timeline */}
      <Card>
        <CardHeader className="border-b border-[#DFE7EF] pb-4">
          <CardTitle className="text-base">Recent activity</CardTitle>
          <CardDescription className="text-xs">
            Latest audited actions across your workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          {demoState.auditLogs.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#53697D]">No activity yet.</p>
          ) : (
            <ol className="relative space-y-3 border-l-2 border-[#DFE7EF] pl-4">
              {demoState.auditLogs.slice(0, 8).map((log) => (
                <li
                  key={log.id}
                  className="relative flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#F28C28]" />
                  <div className="text-[#53697D]">
                    <span className="font-semibold text-[#142E43]">{log.actorName}</span>{" "}
                    {log.action.toLowerCase()}{" "}
                    <span className="font-medium text-[#142E43]">{log.target}</span>
                  </div>
                  <span className="text-xs text-[#53697D] tabular-nums">
                    {formatDateTime(log.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
