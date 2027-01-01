"use client";

import { useMemo, useState } from "react";
import {
  Camera,
  Check,
  ChevronRight,
  Download,
  ImageOff,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  formatDateTime,
  formatDuration,
  formatInr,
  formatTime,
  todayLocalDate,
} from "@/components/admin/format";
import { BackendStatus } from "@/components/backend-status";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DemoState, VisitOutcome } from "@/lib/demo-api";

/* ================= HISTORY / ATTENDANCE (Master-Detail) ================= */
export function AdminAttendanceSection({ demoState }: { demoState: DemoState }) {
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const today = useMemo(() => todayLocalDate(), []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return demoState.attendance.filter((a) => {
      if (dateFilter && a.date !== dateFilter) return false;
      if (!q) return true;
      return a.userName.toLowerCase().includes(q) || a.date.includes(q);
    });
  }, [demoState.attendance, dateFilter, query]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? rows[0] ?? null,
    [rows, selectedId],
  );

  const onDutyCount = demoState.attendance.filter(
    (a) => a.date === today && a.checkOutAt === null,
  ).length;
  const staleCount = demoState.attendance.filter(
    (a) => a.date !== today && a.checkOutAt === null,
  ).length;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Total shifts</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {demoState.attendance.length}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Recorded attendance logs</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">On duty today</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#279B70] tabular-nums">
              {onDutyCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Active shifts for {today}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Unclosed older</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#B86214] tabular-nums">
              {staleCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Previous day shifts still open</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
          <div className="min-w-[220px] flex-1 space-y-1">
            <Label className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
              Search shift
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#53697D]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Employee name or date..."
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
              Date filter
            </Label>
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-[170px]"
              aria-label="Filter by date"
            />
          </div>
          {dateFilter && (
            <Button type="button" variant="outline" onClick={() => setDateFilter("")}>
              Clear
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-[#DFE7EF] pb-3.5">
            <CardTitle className="text-base">Shift history</CardTitle>
            <CardDescription className="text-xs">
              Click any row to inspect shift details.
            </CardDescription>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-[#F7F9FC]">
                <TableHead>Date</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Check in</TableHead>
                <TableHead>Check out</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => {
                const isStaleOpen = a.checkOutAt === null && a.date !== today;
                const badgeStatus = a.checkOutAt
                  ? "Completed"
                  : isStaleOpen
                    ? "Pending"
                    : "On Duty";
                const isSelected = selected?.id === a.id;
                return (
                  <TableRow
                    key={a.id}
                    data-state={isSelected ? "selected" : undefined}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(a.id)}
                  >
                    <TableCell className="tabular-nums">{a.date}</TableCell>
                    <TableCell className="font-semibold text-[#142E43]">{a.userName}</TableCell>
                    <TableCell className="tabular-nums">{formatTime(a.checkInAt)}</TableCell>
                    <TableCell className="tabular-nums">
                      {a.checkOutAt ? formatTime(a.checkOutAt) : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={badgeStatus} />
                    </TableCell>
                  </TableRow>
                );
              })}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-sm text-[#53697D]">
                    No attendance records match your filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Card className="h-fit">
          <CardHeader className="border-b border-[#DFE7EF] pb-4">
            <CardTitle className="text-base">
              {selected ? selected.userName : "Shift details"}
            </CardTitle>
            <CardDescription className="text-xs">
              {selected ? `Shift date · ${selected.date}` : "Select a shift record"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-xs">
            {selected ? (
              <>
                <div className="divide-y divide-[#DFE7EF]">
                  <div className="flex justify-between py-2 first:pt-0">
                    <span className="text-[#53697D]">Check in</span>
                    <span className="font-semibold text-[#142E43] tabular-nums">
                      {formatTime(selected.checkInAt)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#53697D]">Check out</span>
                    <span className="font-semibold text-[#142E43] tabular-nums">
                      {selected.checkOutAt ? formatTime(selected.checkOutAt) : "Open"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#53697D]">Duration</span>
                    <span className="font-semibold text-[#142E43] tabular-nums">
                      {selected.checkOutAt === null && selected.date !== today
                        ? "Unclosed"
                        : formatDuration(selected.checkInAt, selected.checkOutAt)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#53697D]">Location mode</span>
                    <span className="font-medium text-[#142E43]">{selected.locationMode}</span>
                  </div>
                  <div className="flex justify-between py-2 last:pb-0">
                    <span className="text-[#53697D]">Sync status</span>
                    <StatusBadge status={selected.syncStatus} />
                  </div>
                </div>
                <div
                  className={`rounded-[12px] border p-3.5 ${
                    selected.checkOutAt === null && selected.date !== today
                      ? "border-[#F7D7B5] bg-[#FEF3E7] text-[#B86214]"
                      : "border-[#BEE5D6] bg-[#E9F7F1] text-[#1E7E5A]"
                  }`}
                >
                  <p className="font-semibold">
                    {selected.checkOutAt
                      ? "Shift completed"
                      : selected.date !== today
                        ? "Unclosed previous-day shift"
                        : "Currently on duty"}
                  </p>
                  <p className="mt-0.5 text-[#53697D]">
                    {selected.checkOutAt
                      ? "Both check-in and check-out timestamps are recorded."
                      : selected.date !== today
                        ? "Does not count as today's active duty session."
                        : "Active shift for today."}
                  </p>
                </div>
              </>
            ) : (
              <p className="py-6 text-center text-[#53697D]">No shift selected.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ================= CLINIC VISITS (Figma Master-Detail) ================= */
export function AdminVisitsSection({ demoState }: { demoState: DemoState }) {
  const [query, setQuery] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState<"ALL" | VisitOutcome>("ALL");
  const [distributorFilter, setDistributorFilter] = useState<string>("ALL");
  const today = useMemo(() => todayLocalDate(), []);

  const ordersByVisitId = useMemo(() => {
    const map = new Map<string, DemoState["orders"][number]>();
    for (const o of demoState.orders) {
      if (o.visitId) map.set(o.visitId, o);
    }
    return map;
  }, [demoState.orders]);

  const distributorOptions = useMemo(() => {
    const values = new Set<string>();
    for (const v of demoState.visits) {
      if (v.distributorName?.trim()) values.add(v.distributorName.trim());
    }
    for (const d of demoState.distributors) {
      if (d.name.trim()) values.add(d.name.trim());
    }
    return Array.from(values).sort((a, b) => a.localeCompare(b));
  }, [demoState.distributors, demoState.visits]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return demoState.visits.filter((v) => {
      if (outcomeFilter !== "ALL" && v.outcome !== outcomeFilter) return false;
      if (
        distributorFilter !== "ALL" &&
        (v.distributorName ?? "").trim().toLowerCase() !== distributorFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.outletName.toLowerCase().includes(q) ||
        v.contactName.toLowerCase().includes(q) ||
        v.userName.toLowerCase().includes(q) ||
        (v.licenseNumber ?? "").toLowerCase().includes(q) ||
        (v.distributorName ?? "").toLowerCase().includes(q)
      );
    });
  }, [demoState.visits, distributorFilter, outcomeFilter, query]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => rows.find((r) => r.id === selectedId) ?? rows[0] ?? null,
    [rows, selectedId],
  );
  const selectedOrder = selected ? (ordersByVisitId.get(selected.id) ?? null) : null;

  const todayCount = demoState.visits.filter((v) => v.visitedAt.startsWith(today)).length;
  const withPhotoCount = demoState.visits.filter((v) => Boolean(v.proofPhotoDataUrl)).length;
  const withOrderCount = demoState.visits.filter((v) => ordersByVisitId.has(v.id)).length;
  const uniqueClinicsCount = useMemo(
    () => new Set(demoState.visits.map((v) => v.outletName.trim().toLowerCase())).size,
    [demoState.visits],
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Total visits</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {demoState.visits.length}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">{todayCount} recorded today</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Photo proof</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#279B70] tabular-nums">
              {withPhotoCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Visits with store photo attached</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">With linked order</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {withOrderCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Converted to medicine order</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Unique clinics</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {uniqueClinicsCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Distinct outlets visited</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Search clinic visit</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#53697D]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Store/clinic, doctor, license no. or rep..."
                className="pl-9"
              />
            </div>
          </div>
          <div className="min-w-[175px] space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Distributor</Label>
            <Select value={distributorFilter} onValueChange={setDistributorFilter}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All distributors" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All distributors</SelectItem>
                {distributorOptions.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-[175px] space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Outcome</Label>
            <Select
              value={outcomeFilter}
              onValueChange={(value) => setOutcomeFilter(value as "ALL" | VisitOutcome)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All outcomes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All outcomes</SelectItem>
                <SelectItem value="Order Discussed">Order Discussed</SelectItem>
                <SelectItem value="Follow-up Scheduled">Follow-up Scheduled</SelectItem>
                <SelectItem value="Product Demo">Product Demo</SelectItem>
                <SelectItem value="General Check-in">General Check-in</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-[#DFE7EF] pb-3.5">
            <CardTitle className="text-base">Clinic visit records</CardTitle>
            <CardDescription className="text-xs">
              Showing {rows.length} of {demoState.visits.length} visits · click any row to inspect
              license, order, and photo proof.
            </CardDescription>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-[#F7F9FC]">
                <TableHead>Store / Clinic</TableHead>
                <TableHead>Doctor / Contact</TableHead>
                <TableHead>License No.</TableHead>
                <TableHead>Linked Order</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((v) => {
                const isSelected = selected?.id === v.id;
                const linkedOrder = ordersByVisitId.get(v.id);
                const hasPhoto = Boolean(v.proofPhotoDataUrl);
                return (
                  <TableRow
                    key={v.id}
                    data-state={isSelected ? "selected" : undefined}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(v.id)}
                  >
                    <TableCell>
                      <p className="font-semibold text-[#142E43]">{v.outletName}</p>
                      <p className="text-[11px] text-[#53697D] tabular-nums">
                        {v.userName} · {formatDateTime(v.visitedAt)}
                      </p>
                    </TableCell>
                    <TableCell className="text-[#53697D]">{v.contactName}</TableCell>
                    <TableCell className="font-mono text-xs text-[#142E43]">
                      {v.licenseNumber || "—"}
                    </TableCell>
                    <TableCell>
                      {linkedOrder ? (
                        <div>
                          <p className="text-xs font-semibold text-[#142E43] tabular-nums">
                            {linkedOrder.orderNumber}
                          </p>
                          <p className="text-[11px] text-[#53697D] tabular-nums">
                            {formatInr(linkedOrder.totalAmount)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-[#53697D]">Visit only</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            hasPhoto
                              ? "inline-flex items-center gap-1 rounded-full border border-[#BEE5D6] bg-[#E9F7F1] px-2 py-0.5 text-[10px] font-semibold text-[#1E7E5A]"
                              : "inline-flex items-center gap-1 rounded-full border border-[#F7D7B5] bg-[#FEF3E7] px-2 py-0.5 text-[10px] font-semibold text-[#B86214]"
                          }
                        >
                          <Camera className="h-3 w-3" aria-hidden="true" />
                          {hasPhoto ? "Photo" : "No photo"}
                        </span>
                        <StatusBadge status={v.syncStatus} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-sm text-[#53697D]">
                    No visits match your filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Card className="h-fit">
          <CardHeader className="border-b border-[#DFE7EF] pb-4">
            <CardTitle className="text-base">
              {selected ? selected.outletName : "Visit inspector"}
            </CardTitle>
            <CardDescription className="text-xs">
              {selected ? `Logged ${formatDateTime(selected.visitedAt)}` : "Select a clinic visit"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-xs">
            {selected ? (
              <>
                <div className="divide-y divide-[#DFE7EF]">
                  <div className="flex justify-between gap-2 py-2 first:pt-0">
                    <span className="text-[#53697D]">Doctor / Contact</span>
                    <span className="text-right font-semibold text-[#142E43]">
                      {selected.contactName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <span className="text-[#53697D]">License number</span>
                    <span className="font-mono font-semibold text-[#142E43]">
                      {selected.licenseNumber || "Not provided"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <span className="text-[#53697D]">Distributor</span>
                    <span className="text-right font-semibold text-[#142E43]">
                      {selected.distributorName || selectedOrder?.distributorName || "Unassigned"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <span className="text-[#53697D]">Phone</span>
                    <span className="font-medium text-[#142E43] tabular-nums">
                      {selected.phone || "Not provided"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <span className="text-[#53697D]">Employee</span>
                    <span className="font-medium text-[#142E43]">{selected.userName}</span>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <span className="text-[#53697D]">Location</span>
                    <span className="text-right font-medium text-[#142E43] tabular-nums">
                      {typeof selected.lat === "number" && typeof selected.lng === "number"
                        ? `${selected.lat.toFixed(4)}, ${selected.lng.toFixed(4)}`
                        : selected.locationMode}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2 last:pb-0">
                    <span className="text-[#53697D]">Sync</span>
                    <StatusBadge status={selected.syncStatus} />
                  </div>
                </div>

                {/* Photo Proof preview */}
                <div className="space-y-2">
                  <p className="font-semibold text-[#142E43]">Photo proof</p>
                  {selected.proofPhotoDataUrl ? (
                    <div className="overflow-hidden rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selected.proofPhotoDataUrl}
                        alt={`Visit proof at ${selected.outletName}`}
                        className="h-44 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 rounded-[12px] border border-dashed border-[#CBD5E1] bg-[#F7F9FC] px-3.5 py-4 text-[#53697D]">
                      <ImageOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>No photo attached for this visit.</span>
                    </div>
                  )}
                </div>

                {/* Linked Order details */}
                {selectedOrder && (
                  <div className="space-y-2 rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#142E43] tabular-nums">
                          {selectedOrder.orderNumber}
                        </p>
                        <p className="text-[11px] text-[#53697D]">
                          {selectedOrder.distributorName || "Distributor"}
                        </p>
                      </div>
                      <StatusBadge status={selectedOrder.status} />
                    </div>
                    <div className="overflow-hidden rounded-[8px] border border-[#DFE7EF] bg-white">
                      <table className="w-full text-[11px]">
                        <thead className="border-b border-[#DFE7EF] bg-[#F7F9FC] text-left text-[#53697D]">
                          <tr>
                            <th className="px-2 py-1.5 font-semibold">Medicine</th>
                            <th className="px-2 py-1.5 text-right font-semibold">Qty</th>
                            <th className="px-2 py-1.5 text-right font-semibold">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#DFE7EF]">
                          {selectedOrder.lines.map((line, idx) => (
                            <tr key={`${selectedOrder.id}-${line.productId}-${idx}`}>
                              <td className="px-2 py-1.5 font-medium text-[#142E43]">
                                {line.productName}
                              </td>
                              <td className="px-2 py-1.5 text-right tabular-nums">
                                {line.quantity}
                              </td>
                              <td className="px-2 py-1.5 text-right font-semibold tabular-nums">
                                {formatInr(line.lineTotal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-xs font-semibold text-[#142E43]">
                      <span>Order total</span>
                      <span className="tabular-nums">{formatInr(selectedOrder.totalAmount)}</span>
                    </div>
                  </div>
                )}

                <div className="rounded-[12px] border border-[#BEE5D6] bg-[#E9F7F1] p-3.5">
                  <p className="font-semibold text-[#1E7E5A]">Visit notes · {selected.outcome}</p>
                  <p className="mt-1 leading-relaxed text-[#142E43]">
                    {selected.notes || "No field notes added for this visit."}
                  </p>
                </div>
              </>
            ) : (
              <p className="py-6 text-center text-[#53697D]">No visit selected.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ================= ORDERS (Master-Detail) ================= */
interface AdminOrdersSectionProps {
  demoState: DemoState;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  orderFilter: "ALL" | "Pending" | "Approved" | "Rejected";
  onOrderFilterChange: (value: "ALL" | "Pending" | "Approved" | "Rejected") => void;
  onReviewOrder: (orderId: string, status: "Approved" | "Rejected") => Promise<void>;
}

export function AdminOrdersSection({
  demoState,
  searchQuery,
  onSearchQueryChange,
  orderFilter,
  onOrderFilterChange,
  onReviewOrder,
}: AdminOrdersSectionProps) {
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return demoState.orders.filter((order) => {
      if (orderFilter !== "ALL" && order.status !== orderFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.outletName.toLowerCase().includes(q) ||
        order.userName.toLowerCase().includes(q)
      );
    });
  }, [demoState.orders, orderFilter, searchQuery]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => filteredOrders.find((o) => o.id === selectedId) ?? filteredOrders[0] ?? null,
    [filteredOrders, selectedId],
  );

  const approvedCount = demoState.orders.filter((o) => o.status === "Approved").length;
  const pendingCount = demoState.orders.filter((o) => o.status === "Pending").length;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Orders total</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {demoState.orders.length}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Submitted by active field reps</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Approved</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#279B70] tabular-nums">
              {approvedCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Ready for dispatch</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Pending review</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#B86214] tabular-nums">
              {pendingCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Awaiting admin approval</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
          <div className="min-w-[220px] flex-1 space-y-1">
            <Label className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
              Search order
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#53697D]" />
              <Input
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                placeholder="Order ID, clinic or employee..."
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
              Status
            </Label>
            <Select
              value={orderFilter}
              onValueChange={(value) =>
                onOrderFilterChange(value as "ALL" | "Pending" | "Approved" | "Rejected")
              }
            >
              <SelectTrigger className="w-[170px]">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Approved">Approved</SelectItem>
                <SelectItem value="Rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-[#DFE7EF] pb-3.5">
            <CardTitle className="text-base">Order management</CardTitle>
            <CardDescription className="text-xs">
              Click any order row to inspect line items and approve or reject.
            </CardDescription>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-[#F7F9FC]">
                <TableHead>Order ID / Time</TableHead>
                <TableHead>Clinic / Outlet</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((o) => {
                const isSelected = selected?.id === o.id;
                return (
                  <TableRow
                    key={o.id}
                    data-state={isSelected ? "selected" : undefined}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(o.id)}
                  >
                    <TableCell>
                      <p className="font-semibold text-[#142E43] tabular-nums">{o.orderNumber}</p>
                      <p className="text-[11px] text-[#53697D] tabular-nums">
                        {formatDateTime(o.createdAt)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-[#142E43]">{o.outletName}</p>
                      <p className="text-xs text-[#53697D]">{o.userName}</p>
                    </TableCell>
                    <TableCell className="font-semibold text-[#142E43] tabular-nums">
                      {formatInr(o.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                  </TableRow>
                );
              })}
              {filteredOrders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-sm text-[#53697D]">
                    No orders match your filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Card className="h-fit">
          <CardHeader className="border-b border-[#DFE7EF] pb-4">
            <CardTitle className="text-base tabular-nums">
              {selected ? selected.orderNumber : "Order details"}
            </CardTitle>
            <CardDescription className="text-xs">
              {selected ? `Created ${formatDateTime(selected.createdAt)}` : "Select an order row"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-xs">
            {selected ? (
              <>
                <div className="divide-y divide-[#DFE7EF]">
                  <div className="flex justify-between py-2 first:pt-0">
                    <span className="text-[#53697D]">Ordered by</span>
                    <span className="font-semibold text-[#142E43]">{selected.userName}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#53697D]">Clinic / Outlet</span>
                    <span className="font-medium text-[#142E43]">{selected.outletName}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[#53697D]">Line items</span>
                    <span className="font-medium text-[#142E43] tabular-nums">
                      {selected.lines.length} product(s)
                    </span>
                  </div>
                  <div className="flex justify-between py-2 last:pb-0">
                    <span className="text-[#53697D]">Order value</span>
                    <span className="font-semibold text-[#142E43] tabular-nums">
                      {formatInr(selected.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="overflow-hidden rounded-[10px] border border-[#DFE7EF]">
                  <table className="w-full text-[11px]">
                    <thead className="border-b border-[#DFE7EF] bg-[#F7F9FC] text-left text-[#53697D]">
                      <tr>
                        <th className="px-2.5 py-1.5 font-semibold">Product</th>
                        <th className="px-2.5 py-1.5 text-right font-semibold">Qty</th>
                        <th className="px-2.5 py-1.5 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DFE7EF]">
                      {selected.lines.map((line, idx) => (
                        <tr key={`${selected.id}-${line.productId}-${idx}`}>
                          <td className="px-2.5 py-1.5 font-medium text-[#142E43]">
                            {line.productName}
                          </td>
                          <td className="px-2.5 py-1.5 text-right tabular-nums">{line.quantity}</td>
                          <td className="px-2.5 py-1.5 text-right font-semibold tabular-nums">
                            {formatInr(line.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div
                  className={`rounded-[12px] border p-3.5 ${
                    selected.status === "Approved"
                      ? "border-[#BEE5D6] bg-[#E9F7F1] text-[#1E7E5A]"
                      : selected.status === "Rejected"
                        ? "border-[#F7CFCF] bg-[#FEEFEF] text-[#C03535]"
                        : "border-[#F7D7B5] bg-[#FEF3E7] text-[#B86214]"
                  }`}
                >
                  <p className="font-semibold">Status: {selected.status}</p>
                  <p className="mt-0.5 text-[#53697D]">
                    {selected.reviewedBy
                      ? `Reviewed by ${selected.reviewedBy} (${formatDateTime(selected.reviewedAt)})`
                      : selected.notes || "Waiting for admin review."}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void onReviewOrder(selected.id, "Approved")}
                    className="bg-[#279B70] hover:bg-[#1E7E5A]"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void onReviewOrder(selected.id, "Rejected")}
                    className="border-[#F7CFCF] text-[#C03535] hover:bg-[#FEEFEF]"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </>
            ) : (
              <p className="py-6 text-center text-[#53697D]">No order selected.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ================= EMPLOYEES (Figma Directory + Modals) ================= */
interface AdminTeamSectionProps {
  demoState: DemoState;
  currentUserId: string;
  newName: string;
  newEmployeeCode: string;
  newEmail: string;
  newPhone: string;
  newDistributor: string;
  newPassword: string;
  newRole: "employee" | "admin" | "manager";
  newTerritory: string;
  teamError: string | null;
  onNewNameChange: (v: string) => void;
  onNewEmployeeCodeChange: (v: string) => void;
  onNewEmailChange: (v: string) => void;
  onNewPhoneChange: (v: string) => void;
  onNewDistributorChange: (v: string) => void;
  onNewPasswordChange: (v: string) => void;
  onNewRoleChange: (v: "employee" | "admin" | "manager") => void;
  onNewTerritoryChange: (v: string) => void;
  onAddTeamMember: (e: React.FormEvent) => Promise<boolean>;
  onChangeUserRole: (userId: string, role: "employee" | "admin" | "manager") => Promise<void>;
  onToggleUserStatus: (userId: string, current: "Active" | "Inactive") => Promise<void>;
  onUpdateUserDistributors?: (
    userId: string,
    assignedDistributors: string[],
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
  onViewLocation: (userId: string) => void;
  newAssignedDistributors?: string[];
  onNewAssignedDistributorsChange?: (v: string[]) => void;
}

const DEFAULT_DISTRIBUTORS = [
  "Shree Balaji Distributors",
  "Mahadev Pharma Distributors",
  "Central India MedSupply",
  "Chhattisgarh Pharma Link",
];

function formatLastGpsLabel(iso: string | null): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const now = new Date();
  const sameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    dt.getFullYear() === yesterday.getFullYear() &&
    dt.getMonth() === yesterday.getMonth() &&
    dt.getDate() === yesterday.getDate();
  const timeText = dt.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  if (sameDay) return `${timeText.toUpperCase()} IST`;
  if (isYesterday) return `Yesterday, ${timeText.toUpperCase()}`;
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export function AdminTeamSection({
  demoState,
  currentUserId,
  newName,
  newEmployeeCode,
  newEmail,
  newPhone,
  newDistributor,
  newPassword,
  newRole,
  newTerritory,
  teamError,
  onNewNameChange,
  onNewEmployeeCodeChange,
  onNewEmailChange,
  onNewPhoneChange,
  onNewDistributorChange,
  onNewPasswordChange,
  onNewRoleChange,
  onNewTerritoryChange,
  onAddTeamMember,
  onChangeUserRole,
  onToggleUserStatus,
  onUpdateUserDistributors,
  onViewLocation,
  newAssignedDistributors,
  onNewAssignedDistributorsChange,
}: AdminTeamSectionProps) {
  const [query, setQuery] = useState("");
  const [territoryFilter, setTerritoryFilter] = useState<string>("ALL");
  const [dutyFilter, setDutyFilter] = useState<"ALL" | "on_duty" | "off_duty" | "inactive">("ALL");
  const [showAddModal, setShowAddModal] = useState(false);
  const [detailUserId, setDetailUserId] = useState<string | null>(null);
  const [editingDistributors, setEditingDistributors] = useState<string[] | null>(null);
  const [savingDistributors, setSavingDistributors] = useState(false);
  const today = useMemo(() => todayLocalDate(), []);

  // Brivet admins are not employees and must not appear in the Employee directory or KPIs.
  const employeeUsers = useMemo(
    () => demoState.users.filter((u) => u.role !== "admin"),
    [demoState.users],
  );

  const distributorOptions = useMemo(() => {
    const fromDirectory = demoState.distributors.map((d) => d.name.trim()).filter(Boolean);
    const existing = employeeUsers
      .flatMap((u) => [u.assignedDistributor ?? "", ...(u.assignedDistributors ?? [])])
      .map((v) => v.trim())
      .filter(Boolean);
    const combined = Array.from(new Set([...fromDirectory, ...existing]));
    return combined.length > 0 ? combined : DEFAULT_DISTRIBUTORS;
  }, [demoState.distributors, employeeUsers]);

  const selectedAddDistributors = useMemo(() => {
    if (newAssignedDistributors) return newAssignedDistributors;
    return newDistributor ? [newDistributor] : [];
  }, [newAssignedDistributors, newDistributor]);

  const toggleAddDistributor = (dist: string) => {
    const next = selectedAddDistributors.includes(dist)
      ? selectedAddDistributors.filter((d) => d !== dist)
      : [...selectedAddDistributors, dist];
    if (onNewAssignedDistributorsChange) {
      onNewAssignedDistributorsChange(next);
    }
    onNewDistributorChange(next[0] ?? "");
  };

  const getUserDistributors = (user: DemoState["users"][number]): string[] => {
    const list = [
      ...(user.assignedDistributors ?? []),
      ...(user.assignedDistributor ? [user.assignedDistributor] : []),
    ]
      .map((v) => v.trim())
      .filter(Boolean);
    return Array.from(new Set(list));
  };

  const territoryOptions = useMemo(() => {
    const values = employeeUsers.map((u) => u.territoryLabel.trim()).filter(Boolean);
    return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b));
  }, [employeeUsers]);

  const onDutyUserIds = useMemo(() => {
    const ids = new Set<string>();
    for (const a of demoState.attendance) {
      if (a.date === today && a.checkOutAt === null) ids.add(a.userId);
    }
    return ids;
  }, [demoState.attendance, today]);

  const lastLocationByUser = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of demoState.locations) {
      const prev = map.get(loc.userId);
      if (!prev || new Date(loc.capturedAt).getTime() > new Date(prev).getTime()) {
        map.set(loc.userId, loc.capturedAt);
      }
    }
    return map;
  }, [demoState.locations]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...employeeUsers]
      .sort((a, b) =>
        (a.employeeCode || a.email).localeCompare(b.employeeCode || b.email, undefined, {
          numeric: true,
        }),
      )
      .filter((u) => {
        if (territoryFilter !== "ALL" && u.territoryLabel !== territoryFilter) return false;
        const isOnDuty = u.status === "Active" && onDutyUserIds.has(u.id);
        if (dutyFilter === "on_duty" && !isOnDuty) return false;
        if (dutyFilter === "off_duty" && (isOnDuty || u.status === "Inactive")) return false;
        if (dutyFilter === "inactive" && u.status !== "Inactive") return false;
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          (u.employeeCode ?? "").toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.territoryLabel.toLowerCase().includes(q) ||
          (u.assignedDistributor ?? "").toLowerCase().includes(q)
        );
      });
  }, [employeeUsers, dutyFilter, onDutyUserIds, query, territoryFilter]);

  const detailUser = useMemo(
    () => (detailUserId ? (employeeUsers.find((u) => u.id === detailUserId) ?? null) : null),
    [employeeUsers, detailUserId],
  );

  const onDutyCount = employeeUsers.filter(
    (u) => u.status === "Active" && onDutyUserIds.has(u.id),
  ).length;
  const offDutyCount = Math.max(0, employeeUsers.length - onDutyCount);
  const territoriesCount = territoryOptions.length;

  const handleSubmitModal = async (e: React.FormEvent) => {
    const ok = await onAddTeamMember(e);
    if (ok) setShowAddModal(false);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip (exact Figma: Total employees / On duty / Off duty) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Total employees</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {employeeUsers.length}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">
              {territoriesCount} active {territoriesCount === 1 ? "territory" : "territories"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">On duty</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {onDutyCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Eligible for scheduled GPS</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Off duty</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {offDutyCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">No background tracking</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar (exact Figma: Search employee / Territory / Duty status / Add employee) */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Search employee</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#53697D]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name or employee ID"
                className="pl-9"
              />
            </div>
          </div>

          <div className="min-w-[165px] space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Territory</Label>
            <Select value={territoryFilter} onValueChange={setTerritoryFilter}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All territories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All territories</SelectItem>
                {territoryOptions.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-[155px] space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Duty status</Label>
            <Select
              value={dutyFilter}
              onValueChange={(value) =>
                setDutyFilter(value as "ALL" | "on_duty" | "off_duty" | "inactive")
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="on_duty">On duty</SelectItem>
                <SelectItem value="off_duty">Off duty</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button type="button" onClick={() => setShowAddModal(true)} className="h-10 px-5">
            Add employee
          </Button>
        </CardContent>
      </Card>

      {/* Centered Figma Modal Overlay: Add employee */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-employee-title"
          onKeyDown={(e) => {
            if (e.key === "Escape") setShowAddModal(false);
          }}
        >
          <div
            className="fixed inset-0 bg-[#142E43]/40 backdrop-blur-[2px]"
            onClick={() => setShowAddModal(false)}
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-[24px] border border-[#DFE7EF] bg-white p-6 shadow-[0_24px_60px_rgba(20,46,67,0.18)] sm:p-7">
            <div className="mb-5">
              <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                TEAM
              </p>
              <h2
                id="add-employee-title"
                className="mt-1 font-[family-name:var(--font-manrope)] text-[26px] font-bold tracking-tight text-[#142E43]"
              >
                Add employee
              </h2>
              <p className="mt-1 text-sm text-[#53697D]">
                Create an employee profile and assign a distributor for the field team.
              </p>
            </div>

            <form onSubmit={(e) => void handleSubmitModal(e)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="modal-emp-name" className="text-xs font-semibold text-[#142E43]">
                  Full name <span className="text-[#C03535]">*</span>
                </Label>
                <Input
                  id="modal-emp-name"
                  value={newName}
                  onChange={(e) => onNewNameChange(e.target.value)}
                  placeholder="Ananya Soni"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modal-emp-id" className="text-xs font-semibold text-[#142E43]">
                  Employee ID
                </Label>
                <Input
                  id="modal-emp-id"
                  value={newEmployeeCode}
                  onChange={(e) => onNewEmployeeCodeChange(e.target.value)}
                  placeholder="BRV-EMP-021 (must be unique)"
                  aria-describedby="modal-emp-id-hint"
                  className="h-11 rounded-[12px]"
                />
                <p id="modal-emp-id-hint" className="text-[11px] text-[#53697D]">
                  Optional. If provided, it must be unique across all users.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modal-emp-email" className="text-xs font-semibold text-[#142E43]">
                  Email <span className="text-[#C03535]">*</span>
                </Label>
                <Input
                  id="modal-emp-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => onNewEmailChange(e.target.value)}
                  placeholder="ananya@brivet.com"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="modal-emp-territory"
                  className="text-xs font-semibold text-[#142E43]"
                >
                  Territory
                </Label>
                <Input
                  id="modal-emp-territory"
                  value={newTerritory}
                  onChange={(e) => onNewTerritoryChange(e.target.value)}
                  placeholder="Raipur"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modal-emp-phone" className="text-xs font-semibold text-[#142E43]">
                  Phone
                </Label>
                <Input
                  id="modal-emp-phone"
                  value={newPhone}
                  onChange={(e) => onNewPhoneChange(e.target.value)}
                  placeholder="+91 90000 12858"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#142E43]">
                  Assigned distributors
                </Label>
                <div className="flex flex-wrap gap-1.5 rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-2.5">
                  {distributorOptions.map((dist) => {
                    const checked = selectedAddDistributors.includes(dist);
                    return (
                      <button
                        key={dist}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleAddDistributor(dist)}
                        className={
                          checked
                            ? "inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-[#142E43] bg-[#142E43] px-3 py-1 text-[11px] font-semibold text-white transition-colors"
                            : "inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-[#DFE7EF] bg-white px-3 py-1 text-[11px] font-medium text-[#53697D] transition-colors hover:border-[#142E43]/40 hover:text-[#142E43]"
                        }
                      >
                        {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                        {dist}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#53697D]">
                  Employees can only place clinic-visit orders with assigned distributors.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="modal-emp-role" className="text-xs font-semibold text-[#142E43]">
                    Role
                  </Label>
                  <Select
                    value={newRole}
                    onValueChange={(value) =>
                      onNewRoleChange(value as "employee" | "admin" | "manager")
                    }
                  >
                    <SelectTrigger id="modal-emp-role" className="h-11 rounded-[12px]">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employee">Employee</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="modal-emp-pass" className="text-xs font-semibold text-[#142E43]">
                    Password
                  </Label>
                  <Input
                    id="modal-emp-pass"
                    type="password"
                    value={newPassword}
                    onChange={(e) => onNewPasswordChange(e.target.value)}
                    placeholder="Optional (OTP)"
                    className="h-11 rounded-[12px]"
                  />
                </div>
              </div>

              {teamError && (
                <p className="rounded-[10px] border border-[#F7CFCF] bg-[#FEEFEF] px-3 py-2 text-xs font-medium text-[#C03535]">
                  {teamError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-[12px] px-5"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" className="h-11 rounded-[12px] px-5">
                  Save employee
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full-Width Figma Employees Table */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-[#DFE7EF] pb-3.5">
          <CardTitle className="text-base">Employees</CardTitle>
          <CardDescription className="text-xs">
            Showing {filteredUsers.length} of {employeeUsers.length} employees · sorted by employee
            ID
          </CardDescription>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-[#F7F9FC]">
              <TableHead>Employee</TableHead>
              <TableHead>Territory</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Duty status</TableHead>
              <TableHead>Last recorded GPS</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.map((u) => {
              const isInactive = u.status === "Inactive";
              const isOnDuty = !isInactive && onDutyUserIds.has(u.id);
              const lastGps = lastLocationByUser.get(u.id) ?? null;
              const canViewLocation = u.role === "employee" && (isOnDuty || Boolean(lastGps));
              return (
                <TableRow
                  key={u.id}
                  className={isInactive ? "cursor-pointer opacity-70" : "cursor-pointer"}
                  onClick={() => setDetailUserId(u.id)}
                >
                  <TableCell>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-[#142E43]">{u.name}</p>
                        {isInactive && (
                          <span className="inline-flex items-center rounded-full border border-[#F7CFCF] bg-[#FEEFEF] px-2 py-0.5 text-[10px] font-semibold text-[#C03535]">
                            Inactive
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#53697D]">{u.employeeCode || u.email}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-[#53697D]">{u.territoryLabel}</TableCell>
                  <TableCell className="text-[#53697D] tabular-nums">{u.phone || "—"}</TableCell>
                  <TableCell>
                    <span
                      className={
                        isInactive
                          ? "inline-flex items-center rounded-full border border-[#F7CFCF] bg-[#FEEFEF] px-2.5 py-0.5 text-[11px] font-semibold text-[#C03535]"
                          : isOnDuty
                            ? "inline-flex items-center rounded-full border border-[#BEE5D6] bg-[#E9F7F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E7E5A]"
                            : "inline-flex items-center rounded-full border border-[#DFE7EF] bg-[#EEF3F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#53697D]"
                      }
                    >
                      {isInactive ? "Inactive" : isOnDuty ? "On duty" : "Off duty"}
                    </span>
                  </TableCell>
                  <TableCell className="text-[#53697D] tabular-nums">
                    {formatLastGpsLabel(lastGps)}
                  </TableCell>
                  <TableCell
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {canViewLocation && (
                        <button
                          type="button"
                          onClick={() => onViewLocation(u.id)}
                          className="inline-flex cursor-pointer items-center gap-0.5 text-xs font-semibold text-[#142E43] transition-colors hover:text-[#F28C28]"
                        >
                          View location
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {u.id !== currentUserId && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void onToggleUserStatus(u.id, u.status)}
                          className={
                            isInactive
                              ? "h-7 rounded-[8px] border-[#BEE5D6] px-2.5 text-[11px] font-semibold text-[#1E7E5A] hover:bg-[#E9F7F1]"
                              : "h-7 rounded-[8px] border-[#F7CFCF] px-2.5 text-[11px] font-semibold text-[#C03535] hover:bg-[#FEEFEF]"
                          }
                        >
                          {isInactive ? "Activate" : "Deactivate"}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {filteredUsers.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-[#53697D]">
                  No employees match your filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        <div className="border-t border-[#DFE7EF] p-4 sm:p-5">
          <div className="rounded-[12px] border border-[#DFE7EF] bg-[#EEF3F8]/70 px-4 py-3 text-xs">
            <p className="font-semibold text-[#142E43]">Duty and location visibility</p>
            <p className="mt-0.5 text-[#53697D]">
              Admins can review the last successful capture. Off-duty activity does not trigger
              background location attempts.
            </p>
          </div>
        </div>
      </Card>

      {/* Member profile modal (opens on row click) */}
      {detailUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="employee-detail-title"
          onKeyDown={(e) => {
            if (e.key === "Escape") setDetailUserId(null);
          }}
        >
          <div
            className="fixed inset-0 bg-[#142E43]/40 backdrop-blur-[2px]"
            onClick={() => setDetailUserId(null)}
          />
          <div className="relative z-10 w-full max-w-[420px] rounded-[20px] border border-[#DFE7EF] bg-white p-6 shadow-[0_24px_60px_rgba(20,46,67,0.18)]">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                  EMPLOYEE PROFILE
                </p>
                <h3
                  id="employee-detail-title"
                  className="mt-0.5 font-[family-name:var(--font-manrope)] text-xl font-bold text-[#142E43]"
                >
                  {detailUser.name}
                </h3>
                <p className="text-xs text-[#53697D]">
                  {detailUser.employeeCode ? `${detailUser.employeeCode} · ` : ""}
                  {detailUser.email}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close profile"
                onClick={() => setDetailUserId(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="divide-y divide-[#DFE7EF] text-xs">
              <div className="flex items-center justify-between py-2.5 first:pt-0">
                <span className="text-[#53697D]">Territory</span>
                <span className="font-semibold text-[#142E43]">{detailUser.territoryLabel}</span>
              </div>
              <div className="space-y-2 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#53697D]">Assigned distributors</span>
                  {onUpdateUserDistributors && editingDistributors === null && (
                    <button
                      type="button"
                      onClick={() => setEditingDistributors(getUserDistributors(detailUser))}
                      className="cursor-pointer text-[11px] font-semibold text-[#142E43] underline-offset-2 hover:text-[#F28C28] hover:underline"
                    >
                      Edit
                    </button>
                  )}
                </div>
                {editingDistributors !== null ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5 rounded-[10px] border border-[#DFE7EF] bg-[#F7F9FC] p-2">
                      {distributorOptions.map((dist) => {
                        const checked = editingDistributors.includes(dist);
                        return (
                          <button
                            key={dist}
                            type="button"
                            aria-pressed={checked}
                            onClick={() =>
                              setEditingDistributors((prev) =>
                                prev
                                  ? prev.includes(dist)
                                    ? prev.filter((d) => d !== dist)
                                    : [...prev, dist]
                                  : [dist],
                              )
                            }
                            className={
                              checked
                                ? "inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-[#142E43] bg-[#142E43] px-2.5 py-0.5 text-[11px] font-semibold text-white"
                                : "inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-[#DFE7EF] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#53697D]"
                            }
                          >
                            {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                            {dist}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => setEditingDistributors(null)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={savingDistributors}
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => {
                          if (!onUpdateUserDistributors) return;
                          setSavingDistributors(true);
                          void onUpdateUserDistributors(detailUser.id, editingDistributors).then(
                            (res) => {
                              setSavingDistributors(false);
                              if (res.ok) setEditingDistributors(null);
                            },
                          );
                        }}
                      >
                        {savingDistributors ? "Saving..." : "Save"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {getUserDistributors(detailUser).length > 0 ? (
                      getUserDistributors(detailUser).map((dist) => (
                        <Badge key={dist} variant="secondary" className="text-[11px]">
                          {dist}
                        </Badge>
                      ))
                    ) : (
                      <span className="font-semibold text-[#B86214]">Unassigned</span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[#53697D]">Phone</span>
                <span className="font-medium text-[#142E43] tabular-nums">
                  {detailUser.phone || "Not provided"}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[#53697D]">Account status</span>
                <StatusBadge status={detailUser.status} />
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-[#53697D]">Visits / Orders / GPS</span>
                <span className="font-semibold text-[#142E43] tabular-nums">
                  {demoState.visits.filter((v) => v.userId === detailUser.id).length} /{" "}
                  {demoState.orders.filter((o) => o.userId === detailUser.id).length} /{" "}
                  {demoState.locations.filter((l) => l.userId === detailUser.id).length}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5 last:pb-0">
                <span className="text-[#53697D]">Role</span>
                {detailUser.id === currentUserId ? (
                  <Badge variant="secondary" className="capitalize">
                    {detailUser.role}
                  </Badge>
                ) : (
                  <Select
                    value={detailUser.role}
                    onValueChange={(value) =>
                      void onChangeUserRole(
                        detailUser.id,
                        value as "employee" | "admin" | "manager",
                      )
                    }
                  >
                    <SelectTrigger
                      aria-label={`Change role for ${detailUser.name}`}
                      className="h-8 w-[124px] text-xs capitalize"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employee">Employee</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              {detailUser.id !== currentUserId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void onToggleUserStatus(detailUser.id, detailUser.status)}
                >
                  {detailUser.status === "Active" ? "Deactivate account" : "Activate account"}
                </Button>
              )}
              {detailUser.role === "employee" && (
                <Button
                  type="button"
                  onClick={() => {
                    onViewLocation(detailUser.id);
                    setDetailUserId(null);
                  }}
                >
                  View location
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= REPORTS ================= */
export function AdminReportsSection({
  demoState,
  onDownload,
}: {
  demoState: DemoState;
  onDownload: (type: "attendance" | "visits" | "orders" | "locations") => void;
}) {
  const reports: Array<{
    type: "attendance" | "visits" | "orders" | "locations";
    title: string;
    count: number;
    description: string;
  }> = [
    {
      type: "attendance",
      title: "Attendance report",
      count: demoState.attendance.length,
      description: "Daily check-in/check-out logs and shift timestamps.",
    },
    {
      type: "visits",
      title: "Clinic visits report",
      count: demoState.visits.length,
      description: "Contacts, outcomes, notes, and sync status.",
    },
    {
      type: "orders",
      title: "Orders report",
      count: demoState.orders.length,
      description: "Order totals, review status, and reviewer metadata.",
    },
    {
      type: "locations",
      title: "Locations report",
      count: demoState.locations.length,
      description: "Saved GPS coordinates, accuracy, and capture mode.",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {reports.map((r) => (
        <Card
          key={r.type}
          className="flex flex-col justify-between transition-colors hover:border-[#F28C28]/60"
        >
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">{r.title}</CardTitle>
              <Badge variant="secondary" className="tabular-nums">
                {r.count}
              </Badge>
            </div>
            <CardDescription className="text-xs">{r.description}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onDownload(r.type)}
              className="w-full"
            >
              <Download /> Download .csv
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ================= DISTRIBUTORS (Figma Master-Detail + Add Modal) ================= */
interface AdminDistributorsSectionProps {
  demoState: DemoState;
  onAddDistributor: (payload: {
    name: string;
    code?: string;
    contactName?: string;
    coverage: string;
    phone: string;
    whatsappStatus: "Verified" | "Pending";
  }) => Promise<{ ok: true } | { ok: false; message: string }>;
  onToggleWhatsappStatus: (distributorId: string, current: "Verified" | "Pending") => Promise<void>;
  onOpenOrders: () => void;
}

export function AdminDistributorsSection({
  demoState,
  onAddDistributor,
  onToggleWhatsappStatus,
  onOpenOrders,
}: AdminDistributorsSectionProps) {
  const [query, setQuery] = useState("");
  const [territoryFilter, setTerritoryFilter] = useState<string>("ALL");
  const [channelFilter, setChannelFilter] = useState<"ALL" | "Verified" | "Pending">("ALL");
  const [showAddModal, setShowAddModal] = useState(false);

  // Add distributor modal state
  const [distName, setDistName] = useState("");
  const [distCode, setDistCode] = useState("");
  const [distContact, setDistContact] = useState("");
  const [distCoverage, setDistCoverage] = useState("");
  const [distPhone, setDistPhone] = useState("");
  const [distWhatsappStatus, setDistWhatsappStatus] = useState<"Verified" | "Pending">("Pending");
  const [distError, setDistError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const distributors = demoState.distributors;

  const territoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const d of distributors) {
      d.coverage
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
        .forEach((part) => set.add(part));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [distributors]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...distributors]
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
      .filter((d) => {
        if (
          territoryFilter !== "ALL" &&
          !d.coverage
            .split(",")
            .map((p) => p.trim().toLowerCase())
            .includes(territoryFilter.toLowerCase())
        ) {
          return false;
        }
        if (channelFilter !== "ALL" && d.whatsappStatus !== channelFilter) return false;
        if (!q) return true;
        return (
          d.name.toLowerCase().includes(q) ||
          d.code.toLowerCase().includes(q) ||
          d.coverage.toLowerCase().includes(q) ||
          d.contactName.toLowerCase().includes(q)
        );
      });
  }, [channelFilter, distributors, query, territoryFilter]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  const activeCount = distributors.filter((d) => d.status === "Active").length;
  const verifiedCount = distributors.filter((d) => d.whatsappStatus === "Verified").length;
  const pendingCount = distributors.filter((d) => d.whatsappStatus === "Pending").length;
  const coverageZonesCount = territoryOptions.length;

  const assignedRepsCount = useMemo(() => {
    if (!selected) return 0;
    return demoState.users.filter(
      (u) => (u.assignedDistributor ?? "").trim().toLowerCase() === selected.name.toLowerCase(),
    ).length;
  }, [demoState.users, selected]);

  const latestOrder = demoState.orders[0] ?? null;

  const resetForm = () => {
    setDistName("");
    setDistCode("");
    setDistContact("");
    setDistCoverage("");
    setDistPhone("");
    setDistWhatsappStatus("Pending");
    setDistError(null);
  };

  const handleSubmitDistributor = async (e: React.FormEvent) => {
    e.preventDefault();
    setDistError(null);
    if (distName.trim().length < 2) {
      setDistError("Enter the distributor name.");
      return;
    }
    if (distCoverage.trim().length < 2) {
      setDistError("Enter at least one coverage territory.");
      return;
    }
    if (distPhone.trim().length < 6) {
      setDistError("Enter a valid WhatsApp phone number.");
      return;
    }
    setSaving(true);
    const res = await onAddDistributor({
      name: distName.trim(),
      ...(distCode.trim() ? { code: distCode.trim() } : {}),
      ...(distContact.trim() ? { contactName: distContact.trim() } : {}),
      coverage: distCoverage.trim(),
      phone: distPhone.trim(),
      whatsappStatus: distWhatsappStatus,
    });
    setSaving(false);
    if (!res.ok) {
      setDistError(res.message);
      return;
    }
    resetForm();
    setShowAddModal(false);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip (exact Figma: Active distributors / WhatsApp enabled / Follow-ups) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Active distributors</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {activeCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">
              Coverage across {coverageZonesCount}{" "}
              {coverageZonesCount === 1 ? "territory" : "territories"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">WhatsApp enabled</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {verifiedCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Verified delivery contacts</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-[#53697D]">Follow-ups</p>
            <p className="mt-1.5 font-[family-name:var(--font-manrope)] text-3xl font-bold text-[#142E43] tabular-nums">
              {pendingCount}
            </p>
            <p className="mt-1 text-xs text-[#53697D]">Contact verification pending</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar (exact Figma: Search distributor / Territory / Channel status / Add distributor) */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Search distributor</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#53697D]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name or distributor ID"
                className="pl-9"
              />
            </div>
          </div>

          <div className="min-w-[165px] space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Territory</Label>
            <Select value={territoryFilter} onValueChange={setTerritoryFilter}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All territories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All territories</SelectItem>
                {territoryOptions.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-[155px] space-y-1.5">
            <Label className="text-xs font-semibold text-[#142E43]">Channel status</Label>
            <Select
              value={channelFilter}
              onValueChange={(value) => setChannelFilter(value as "ALL" | "Verified" | "Pending")}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="Verified">Verified</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="h-10 px-5"
          >
            Add distributor
          </Button>
        </CardContent>
      </Card>

      {/* Centered Modal Overlay: Add distributor (matching Add employee Figma modal) */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-distributor-title"
          onKeyDown={(e) => {
            if (e.key === "Escape") setShowAddModal(false);
          }}
        >
          <div
            className="fixed inset-0 bg-[#142E43]/40 backdrop-blur-[2px]"
            onClick={() => setShowAddModal(false)}
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-[460px] overflow-y-auto rounded-[24px] border border-[#DFE7EF] bg-white p-6 shadow-[0_24px_60px_rgba(20,46,67,0.18)] sm:p-7">
            <div className="mb-5">
              <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                PARTNERS
              </p>
              <h2
                id="add-distributor-title"
                className="mt-1 font-[family-name:var(--font-manrope)] text-[26px] font-bold tracking-tight text-[#142E43]"
              >
                Add distributor
              </h2>
              <p className="mt-1 text-sm text-[#53697D]">
                Create a distributor profile so it appears when adding employees and dispatching
                orders.
              </p>
            </div>

            <form onSubmit={(e) => void handleSubmitDistributor(e)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="modal-dist-name" className="text-xs font-semibold text-[#142E43]">
                  Distributor name <span className="text-[#C03535]">*</span>
                </Label>
                <Input
                  id="modal-dist-name"
                  value={distName}
                  onChange={(e) => setDistName(e.target.value)}
                  placeholder="Shree Balaji Distributors"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modal-dist-code" className="text-xs font-semibold text-[#142E43]">
                  Distributor ID
                </Label>
                <Input
                  id="modal-dist-code"
                  value={distCode}
                  onChange={(e) => setDistCode(e.target.value)}
                  placeholder="Auto-generated (e.g. BRV-DST-001)"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="modal-dist-contact"
                  className="text-xs font-semibold text-[#142E43]"
                >
                  Primary contact person
                </Label>
                <Input
                  id="modal-dist-contact"
                  value={distContact}
                  onChange={(e) => setDistContact(e.target.value)}
                  placeholder="Vikram Agrawal"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="modal-dist-coverage"
                  className="text-xs font-semibold text-[#142E43]"
                >
                  Coverage / Territory <span className="text-[#C03535]">*</span>
                </Label>
                <Input
                  id="modal-dist-coverage"
                  value={distCoverage}
                  onChange={(e) => setDistCoverage(e.target.value)}
                  placeholder="Raipur, Durg"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modal-dist-phone" className="text-xs font-semibold text-[#142E43]">
                  WhatsApp / Phone <span className="text-[#C03535]">*</span>
                </Label>
                <Input
                  id="modal-dist-phone"
                  value={distPhone}
                  onChange={(e) => setDistPhone(e.target.value)}
                  placeholder="+91 90000 12421"
                  className="h-11 rounded-[12px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="modal-dist-wa" className="text-xs font-semibold text-[#142E43]">
                  WhatsApp status
                </Label>
                <Select
                  value={distWhatsappStatus}
                  onValueChange={(value) => setDistWhatsappStatus(value as "Verified" | "Pending")}
                >
                  <SelectTrigger id="modal-dist-wa" className="h-11 rounded-[12px]">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending verification</SelectItem>
                    <SelectItem value="Verified">Verified</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {distError && (
                <p className="rounded-[10px] border border-[#F7CFCF] bg-[#FEEFEF] px-3 py-2 text-xs font-medium text-[#C03535]">
                  {distError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-[12px] px-5"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving} className="h-11 rounded-[12px] px-5">
                  {saving ? "Saving..." : "Save distributor"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2-Column Master-Detail Layout (exact Figma: Distributor directory + Inspector) */}
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-[#DFE7EF] pb-3.5">
            <CardTitle className="text-base">Distributor directory</CardTitle>
            <CardDescription className="text-xs">
              Primary contacts and territory assignments
            </CardDescription>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-[#F7F9FC]">
                <TableHead>Distributor</TableHead>
                <TableHead>Coverage</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>WhatsApp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d) => {
                const isSelected = selected?.id === d.id;
                return (
                  <TableRow
                    key={d.id}
                    data-state={isSelected ? "selected" : undefined}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(d.id)}
                  >
                    <TableCell>
                      <div>
                        <p className="font-semibold text-[#142E43]">{d.name}</p>
                        <p className="text-[11px] text-[#53697D]">{d.code}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-[#53697D]">{d.coverage}</TableCell>
                    <TableCell className="text-[#53697D] tabular-nums">{d.phone}</TableCell>
                    <TableCell>
                      <span
                        className={
                          d.whatsappStatus === "Verified"
                            ? "inline-flex items-center rounded-full border border-[#BEE5D6] bg-[#E9F7F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E7E5A]"
                            : "inline-flex items-center rounded-full border border-[#F7D7B5] bg-[#FEF3E7] px-2.5 py-0.5 text-[11px] font-semibold text-[#B86214]"
                        }
                      >
                        {d.whatsappStatus}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-12 text-center text-sm text-[#53697D]">
                    {distributors.length === 0 ? (
                      <div className="space-y-3">
                        <p>No distributors added yet.</p>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            resetForm();
                            setShowAddModal(true);
                          }}
                        >
                          Add first distributor
                        </Button>
                      </div>
                    ) : (
                      "No distributors match your filters."
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Card className="h-fit">
          <CardHeader className="border-b border-[#DFE7EF] pb-4">
            <CardTitle className="text-base">
              {selected ? selected.name : "Distributor details"}
            </CardTitle>
            <CardDescription className="text-xs">
              {selected ? `${selected.code} · ${selected.status}` : "Select a distributor"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-xs">
            {selected ? (
              <>
                <div className="divide-y divide-[#DFE7EF]">
                  <div className="flex justify-between gap-2 py-2 first:pt-0">
                    <span className="text-[#53697D]">Service area</span>
                    <span className="text-right font-semibold text-[#142E43]">
                      {selected.coverage}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <span className="text-[#53697D]">WhatsApp</span>
                    <span className="font-semibold text-[#142E43] tabular-nums">
                      {selected.phone}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <span className="text-[#53697D]">Contact</span>
                    <span className="font-semibold text-[#142E43]">
                      {selected.contactName || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <span className="text-[#53697D]">Assigned reps</span>
                    <span className="font-semibold text-[#142E43] tabular-nums">
                      {assignedRepsCount}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-2 last:pb-0">
                    <span className="text-[#53697D]">Latest order</span>
                    <span className="font-semibold text-[#142E43] tabular-nums">
                      {latestOrder ? latestOrder.orderNumber : "—"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={onOpenOrders}>
                    View recent orders
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void onToggleWhatsappStatus(selected.id, selected.whatsappStatus)
                    }
                  >
                    {selected.whatsappStatus === "Verified" ? "Mark pending" : "Mark verified"}
                  </Button>
                </div>

                <div
                  className={
                    selected.whatsappStatus === "Verified"
                      ? "rounded-[12px] border border-[#BEE5D6] bg-[#E9F7F1] p-3.5"
                      : "rounded-[12px] border border-[#F7D7B5] bg-[#FEF3E7] p-3.5"
                  }
                >
                  <p
                    className={
                      selected.whatsappStatus === "Verified"
                        ? "font-semibold text-[#1E7E5A]"
                        : "font-semibold text-[#B86214]"
                    }
                  >
                    {selected.whatsappStatus === "Verified"
                      ? "Notification channel verified"
                      : "Verification pending"}
                  </p>
                  <p className="mt-0.5 text-[#53697D]">
                    {selected.whatsappStatus === "Verified"
                      ? "Order notifications are sent only to the distributor contact configured for the order."
                      : "Verify this distributor's WhatsApp contact before enabling order notifications."}
                  </p>
                </div>
              </>
            ) : (
              <p className="py-6 text-center text-[#53697D]">
                Select or add a distributor to inspect details.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ================= SETTINGS (Figma 2-Column Preferences + Privacy) ================= */
export function AdminSettingsSection({ demoState }: { demoState: DemoState }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader className="border-b border-[#DFE7EF] pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-[#F28C28]" />
              Workspace preferences
            </CardTitle>
            <CardDescription className="text-xs">
              Active defaults for your Brivet admin workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-5 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                  Workspace
                </Label>
                <Input value="BRIVET India" readOnly />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                  Timezone
                </Label>
                <Input value="IST (UTC+05:30)" readOnly />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                  Currency
                </Label>
                <Input value="INR (₹)" readOnly />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                  Storage
                </Label>
                <Input value={demoState.meta?.storage ?? "MongoDB"} readOnly />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Badge variant="secondary">
                Tier: {demoState.meta?.tier ?? "Starter + Live GPS"}
              </Badge>
              <Badge variant="secondary" className="tabular-nums">
                {demoState.products.length} product SKU(s)
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-[#DFE7EF] pb-4">
            <CardTitle className="text-base">Location privacy</CardTitle>
            <CardDescription className="text-xs">
              How GPS behaves during a duty session.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-xs">
            <div className="divide-y divide-[#DFE7EF]">
              <div className="flex justify-between py-2 first:pt-0">
                <span className="text-[#53697D]">Current capture</span>
                <span className="font-semibold text-[#142E43]">Every 10s (360/hr)</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-[#53697D]">Figma note</span>
                <span className="font-medium text-[#B86214]">Every 30 min</span>
              </div>
              <div className="flex justify-between py-2 last:pb-0">
                <span className="text-[#53697D]">Tracking access</span>
                <span className="font-semibold text-[#142E43]">Admin RBAC only</span>
              </div>
            </div>
            <div className="rounded-[12px] border border-[#BEE5D6] bg-[#E9F7F1] p-3.5">
              <p className="font-semibold text-[#1E7E5A]">Permission required on Android</p>
              <p className="mt-0.5 text-[#53697D]">
                Background location is requested with explicit consent and stops when tracking is
                turned off.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <BackendStatus />
    </div>
  );
}
