"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  ClipboardList,
  Clock3,
  Command,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPinOff,
  Menu,
  Navigation,
  PackagePlus,
  Plus,
  RefreshCw,
  Route,
  Settings,
  ShoppingCart,
  Trash2,
  Truck,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { AdminDashboardOverview } from "@/components/admin/admin-dashboard-overview";
import {
  AdminAttendanceSection,
  AdminDistributorsSection,
  AdminOrdersSection,
  AdminReportsSection,
  AdminSettingsSection,
  AdminTeamSection,
  AdminVisitsSection,
} from "@/components/admin/admin-sections";
import { AdminJourneyView } from "@/components/admin-journey-view";
import { BackendStatus } from "@/components/backend-status";
import { GpsProvider, useGpsTracker, type GpsSyncState } from "@/components/gps-provider";
import { GpsTrackerCard } from "@/components/gps-tracker-card";
import { LoginScreen } from "@/components/login-screen";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { getStoredSession, logoutSession, type AuthSession } from "@/lib/auth";
import {
  downloadReportCsv,
  fetchDemoBootstrap,
  patchDistributorWhatsappStatus,
  patchOrderStatus,
  patchTeamMemberRole,
  patchTeamMemberStatus,
  postCheckIn,
  postCheckOut,
  postDistributor,
  postLocationPoint,
  postOrder,
  postSyncBatch,
  postTeamMember,
  postVisit,
  type DemoState,
  type QueuedOperation,
  type VisitOutcome,
} from "@/lib/demo-api";
import { publicEnv } from "@/lib/env";
import type { GpsSnapshot } from "@/lib/location";
import { cn } from "@/lib/utils";

type ViewMode = "employee" | "admin";
type EmployeeTab = "home" | "attendance" | "visits" | "orders" | "profile";
type AdminTab =
  | "dashboard"
  | "journey"
  | "team"
  | "attendance"
  | "visits"
  | "orders"
  | "reports"
  | "distributors"
  | "settings";

const QUEUE_STORAGE_KEY = "brivet_starter_offline_queue_v1";

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function todayLocalDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const EMPLOYEE_TABS: Array<{ id: EmployeeTab; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "attendance", label: "Attendance", icon: Clock3 },
  { id: "visits", label: "Visits", icon: ClipboardList },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "profile", label: "Profile", icon: User },
];

const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "journey", label: "GPS Tracking", icon: Route },
  { id: "team", label: "Employees", icon: Users },
  { id: "attendance", label: "History", icon: Clock3 },
  { id: "visits", label: "Clinic Visits", icon: ClipboardList },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "distributors", label: "Distributors", icon: Truck },
  { id: "settings", label: "Settings", icon: Settings },
];

const ADMIN_TITLES: Record<AdminTab, { eyebrow: string; title: string; description: string }> = {
  dashboard: {
    eyebrow: "WORKSPACE",
    title: "Field operations overview",
    description: "Live overview of your field team, visits, and orders.",
  },
  journey: {
    eyebrow: "FIELD ACTIVITY",
    title: "GPS tracking",
    description: "Recorded location pins, route segments, and activity timeline.",
  },
  team: {
    eyebrow: "TEAM",
    title: "Employee directory",
    description: "Manage field employees, assignments and current duty status.",
  },
  attendance: {
    eyebrow: "FIELD ACTIVITY",
    title: "Location & shift history",
    description: "Daily check-in and check-out logs across your team.",
  },
  visits: {
    eyebrow: "FIELD ACTIVITY",
    title: "Clinic visits",
    description: "Manual outlet and clinic visit records submitted by field reps.",
  },
  orders: {
    eyebrow: "FIELD ACTIVITY",
    title: "Orders",
    description: "Search, filter, and review submitted field orders.",
  },
  reports: {
    eyebrow: "EXPORTS",
    title: "Reports",
    description: "Download authenticated CSV exports from MongoDB.",
  },
  distributors: {
    eyebrow: "WORKSPACE",
    title: "Distributors",
    description: "Manage distributor coverage and WhatsApp contact details.",
  },
  settings: {
    eyebrow: "WORKSPACE",
    title: "Settings",
    description: "Workspace preferences, backend health, and security.",
  },
};

function ActiveGpsHeaderPill({ onOpen }: { onOpen: () => void }) {
  const { watchId, bgWatcherId } = useGpsTracker();
  if (!watchId && !bgWatcherId) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onOpen}
      className="h-8 border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{bgWatcherId ? "BG GPS Live" : "GPS Live"}</span>
    </Button>
  );
}

export function BrivetDemo() {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [employeeTab, setEmployeeTab] = useState<EmployeeTab>("home");
  const [adminTab, setAdminTab] = useState<AdminTab>("dashboard");
  const [journeyEmployeeId, setJourneyEmployeeId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [demoState, setDemoState] = useState<DemoState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [simulateOffline, setSimulateOffline] = useState(false);
  const [queue, setQueue] = useState<QueuedOperation[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);

  // Visit form state
  const [visitOutlet, setVisitOutlet] = useState("");
  const [visitContact, setVisitContact] = useState("");
  const [visitPhone, setVisitPhone] = useState("");
  const [visitOutcome, setVisitOutcome] = useState<VisitOutcome>("Order Discussed");
  const [visitNotes, setVisitNotes] = useState("");
  const [visitError, setVisitError] = useState<string | null>(null);

  // Order form state
  const [orderOutlet, setOrderOutlet] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [orderLines, setOrderLines] = useState<Array<{ productId: string; quantity: number }>>([
    { productId: "prd-1", quantity: 2 },
  ]);
  const [orderError, setOrderError] = useState<string | null>(null);

  // Admin Team form state
  const [newName, setNewName] = useState("");
  const [newEmployeeCode, setNewEmployeeCode] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newDistributor, setNewDistributor] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"employee" | "admin" | "manager">("employee");
  const [newTerritory, setNewTerritory] = useState("");
  const [teamError, setTeamError] = useState<string | null>(null);

  // Admin filters
  const [orderFilter, setOrderFilter] = useState<"ALL" | "Pending" | "Approved" | "Rejected">(
    "ALL",
  );
  const [searchQuery, setSearchQuery] = useState("");

  const showToast = useCallback((text: string, kind: "ok" | "warn" | "err" = "ok") => {
    setToast({ text, kind });
    setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, 3500);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchDemoBootstrap();
    if (res.ok) {
      setDemoState(res.data);
    } else if (res.unauthorized) {
      setSession(null);
      setDemoState(null);
    } else {
      setError(res.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(QUEUE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as QueuedOperation[];
        if (Array.isArray(parsed)) setQueue(parsed);
      }
    } catch {
      // Ignore invalid local storage state.
    }
    const stored = getStoredSession();
    if (stored) {
      setSession(stored);
      void loadData();
    } else {
      setLoading(false);
    }
    setAuthReady(true);
  }, [loadData]);

  useEffect(() => {
    try {
      window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch {
      // Ignore storage quota issues.
    }
  }, [queue]);

  const isAdmin = session?.user.role === "admin";
  const viewMode: ViewMode = isAdmin ? "admin" : "employee";
  const activeEmployee = useMemo(() => session?.user ?? null, [session]);

  const employeeOpenShift = useMemo(() => {
    if (!demoState || !activeEmployee) return null;
    const today = todayLocalDate();
    return (
      demoState.attendance.find(
        (a) => a.userId === activeEmployee.id && a.checkOutAt === null && a.date === today,
      ) ?? null
    );
  }, [demoState, activeEmployee]);

  const employeeVisits = useMemo(
    () =>
      demoState && activeEmployee
        ? demoState.visits.filter((v) => v.userId === activeEmployee.id)
        : [],
    [demoState, activeEmployee],
  );

  const employeeOrders = useMemo(
    () =>
      demoState && activeEmployee
        ? demoState.orders.filter((o) => o.userId === activeEmployee.id)
        : [],
    [demoState, activeEmployee],
  );

  const orderDraftTotal = useMemo(() => {
    if (!demoState) return 0;
    return orderLines.reduce((sum, line) => {
      const p = demoState.products.find((item) => item.id === line.productId);
      return sum + (p ? p.unitPrice * Math.max(0, line.quantity) : 0);
    }, 0);
  }, [demoState, orderLines]);

  const handleQueueOp = (op: QueuedOperation) => {
    setQueue((prev) => [...prev, op]);
    showToast(`Saved offline: ${op.label}`, "warn");
  };

  const simulateOfflineRef = useRef(simulateOffline);

  useEffect(() => {
    simulateOfflineRef.current = simulateOffline;
  }, [simulateOffline]);

  const handleLocationCaptured = useCallback(
    async (snapshot: GpsSnapshot): Promise<{ state: GpsSyncState; message?: string }> => {
      const payload = {
        lat: snapshot.lat,
        lng: snapshot.lng,
        accuracyMeters: snapshot.accuracyMeters,
        source: snapshot.source,
        mode: snapshot.mode,
        ...(snapshot.simulated ? { simulated: true } : {}),
        capturedAt: snapshot.capturedAt,
      };

      if (simulateOfflineRef.current) {
        setQueue((prev) => [
          ...prev,
          {
            id: `q-loc-${Date.now()}`,
            type: "location",
            label: `GPS (${snapshot.lat.toFixed(4)}, ${snapshot.lng.toFixed(4)})`,
            queuedAt: new Date().toISOString(),
            payload,
          },
        ]);
        return { state: "queued", message: "Queued offline for Admin Journey sync." };
      }

      const res = await postLocationPoint(payload);
      if (!res.ok) {
        if (res.unauthorized) {
          setSession(null);
          return { state: "error", message: "Session expired. Sign in again." };
        }
        setQueue((prev) => [
          ...prev,
          {
            id: `q-loc-${Date.now()}`,
            type: "location",
            label: `GPS (${snapshot.lat.toFixed(4)}, ${snapshot.lng.toFixed(4)})`,
            queuedAt: new Date().toISOString(),
            payload,
          },
        ]);
        return {
          state: "queued",
          message: "Backend unreachable right now. Point queued offline.",
        };
      }

      setDemoState((prev) => (prev ? { ...prev, locations: [...prev.locations, res.data] } : prev));
      return { state: "synced", message: "Synced live to Admin Journey." };
    },
    [],
  );

  const handleSyncQueue = async () => {
    if (queue.length === 0 || simulateOffline) return;
    setSyncing(true);
    const res = await postSyncBatch(queue);
    setSyncing(false);

    if (!res.ok) {
      showToast(res.message, "err");
      return;
    }

    setQueue([]);
    await loadData();
    showToast(`Synced ${res.data.syncedCount} queued record(s) to MongoDB.`, "ok");
  };

  const queueRef = useRef(queue);
  const syncingRef = useRef(syncing);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    syncingRef.current = syncing;
  }, [syncing]);

  // Auto-flush queued offline GPS points and records when connectivity returns.
  useEffect(() => {
    if (!session) return;
    const flushQueue = async () => {
      if (simulateOfflineRef.current || syncingRef.current || queueRef.current.length === 0) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      const batch = [...queueRef.current];
      syncingRef.current = true;
      setSyncing(true);
      const res = await postSyncBatch(batch);
      syncingRef.current = false;
      setSyncing(false);
      if (res.ok) {
        const flushedIds = new Set(batch.map((item) => item.id));
        setQueue((prev) => prev.filter((item) => !flushedIds.has(item.id)));
      }
    };

    const handleOnline = () => {
      void flushQueue();
    };
    window.addEventListener("online", handleOnline);
    const timer = setInterval(() => {
      void flushQueue();
    }, 20_000);
    return () => {
      window.removeEventListener("online", handleOnline);
      clearInterval(timer);
    };
  }, [session]);

  const handleDutyToggle = async () => {
    if (!activeEmployee) return;
    const now = new Date().toISOString();

    if (!employeeOpenShift) {
      if (simulateOffline) {
        handleQueueOp({
          id: `q-${Date.now()}`,
          type: "check-in",
          label: `Start Duty (${activeEmployee.name})`,
          queuedAt: now,
          payload: { timestamp: now },
        });
        return;
      }
      const res = await postCheckIn(now);
      if (!res.ok) return showToast(res.message, "err");
      await loadData();
      showToast("Duty started.", "ok");
    } else {
      if (simulateOffline) {
        handleQueueOp({
          id: `q-${Date.now()}`,
          type: "check-out",
          label: `End Duty (${activeEmployee.name})`,
          queuedAt: now,
          payload: { timestamp: now },
        });
        return;
      }
      const res = await postCheckOut(now);
      if (!res.ok) return showToast(res.message, "err");
      await loadData();
      showToast("Duty ended.", "ok");
    }
  };

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmployee) return;
    setVisitError(null);

    if (visitOutlet.trim().length < 2) {
      setVisitError("Please enter an outlet name (at least 2 characters).");
      return;
    }
    if (visitContact.trim().length < 2) {
      setVisitError("Please enter a contact person name.");
      return;
    }

    const payload = {
      outletName: visitOutlet.trim(),
      contactName: visitContact.trim(),
      phone: visitPhone.trim(),
      outcome: visitOutcome,
      notes: visitNotes.trim(),
    };

    if (simulateOffline) {
      handleQueueOp({
        id: `q-${Date.now()}`,
        type: "visit",
        label: `Visit: ${payload.outletName}`,
        queuedAt: new Date().toISOString(),
        payload: { ...payload, visitedAt: new Date().toISOString() },
      });
    } else {
      const res = await postVisit(payload);
      if (!res.ok) {
        setVisitError(res.message);
        return;
      }
      await loadData();
      showToast(`Visit logged for ${payload.outletName}.`, "ok");
    }

    setVisitOutlet("");
    setVisitContact("");
    setVisitPhone("");
    setVisitNotes("");
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmployee) return;
    setOrderError(null);

    if (orderOutlet.trim().length < 2) {
      setOrderError("Please enter an outlet name for the order.");
      return;
    }

    const cleanLines = orderLines.filter((l) => l.productId && l.quantity > 0);
    if (cleanLines.length === 0) {
      setOrderError("Add at least one product line with quantity 1 or more.");
      return;
    }

    const payload = {
      outletName: orderOutlet.trim(),
      notes: orderNotes.trim(),
      lines: cleanLines,
    };

    if (simulateOffline) {
      handleQueueOp({
        id: `q-${Date.now()}`,
        type: "order",
        label: `Order: ${payload.outletName} (${formatInr(orderDraftTotal)})`,
        queuedAt: new Date().toISOString(),
        payload: { ...payload, createdAt: new Date().toISOString() },
      });
    } else {
      const res = await postOrder(payload);
      if (!res.ok) {
        setOrderError(res.message);
        return;
      }
      await loadData();
      showToast(`Order ${res.data.orderNumber} submitted.`, "ok");
    }

    setOrderOutlet("");
    setOrderNotes("");
    setOrderLines([{ productId: demoState?.products[0]?.id ?? "", quantity: 1 }]);
  };

  const handleOrderReview = async (orderId: string, status: "Approved" | "Rejected") => {
    if (simulateOffline) {
      showToast("Disable offline mode to approve or reject orders.", "warn");
      return;
    }
    const res = await patchOrderStatus(orderId, status);
    if (!res.ok) return showToast(res.message, "err");
    await loadData();
    showToast(`${res.data.orderNumber} marked ${status}.`, "ok");
  };

  const handleAddTeamMember = async (e: React.FormEvent): Promise<boolean> => {
    e.preventDefault();
    setTeamError(null);
    if (newName.trim().length < 2) {
      setTeamError("Enter the team member's full name.");
      return false;
    }
    if (!newEmail.includes("@")) {
      setTeamError("Enter a valid email address.");
      return false;
    }
    if (newPassword && newPassword.length < 8) {
      setTeamError("Password must be at least 8 characters (or leave blank for OTP-only).");
      return false;
    }
    const trimmedCode = newEmployeeCode.trim();
    if (trimmedCode) {
      const duplicate = demoState?.users.find(
        (u) => (u.employeeCode ?? "").trim().toLowerCase() === trimmedCode.toLowerCase(),
      );
      if (duplicate) {
        setTeamError(`Employee ID "${trimmedCode}" is already assigned to ${duplicate.name}.`);
        return false;
      }
    }
    const res = await postTeamMember({
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      territoryLabel: newTerritory.trim() || "Assigned Zone",
      ...(trimmedCode ? { employeeCode: trimmedCode } : {}),
      ...(newPhone.trim() ? { phone: newPhone.trim() } : {}),
      ...(newDistributor.trim() ? { assignedDistributor: newDistributor.trim() } : {}),
      ...(newPassword ? { password: newPassword } : {}),
    });
    if (!res.ok) {
      setTeamError(res.message);
      return false;
    }
    setNewName("");
    setNewEmployeeCode("");
    setNewEmail("");
    setNewPhone("");
    setNewDistributor("");
    setNewPassword("");
    setNewRole("employee");
    setNewTerritory("");
    await loadData();
    showToast(`Added ${res.data.name} (${res.data.role}).`, "ok");
    return true;
  };

  const handleToggleUserStatus = async (userId: string, current: "Active" | "Inactive") => {
    const next = current === "Active" ? "Inactive" : "Active";
    const res = await patchTeamMemberStatus(userId, next);
    if (!res.ok) return showToast(res.message, "err");
    await loadData();
    showToast(`${res.data.name} is now ${next}.`, "ok");
  };

  const handleChangeUserRole = async (userId: string, role: "employee" | "admin" | "manager") => {
    const res = await patchTeamMemberRole(userId, role);
    if (!res.ok) return showToast(res.message, "err");
    await loadData();
    showToast(`${res.data.name} role changed to ${role}.`, "ok");
  };

  const handleAddDistributor = async (payload: {
    name: string;
    code?: string;
    contactName?: string;
    coverage: string;
    phone: string;
    whatsappStatus: "Verified" | "Pending";
  }): Promise<{ ok: true } | { ok: false; message: string }> => {
    const res = await postDistributor(payload);
    if (!res.ok) return { ok: false, message: res.message };
    await loadData();
    showToast(`Added distributor ${res.data.name}.`, "ok");
    return { ok: true };
  };

  const handleToggleDistributorWhatsapp = async (
    distributorId: string,
    current: "Verified" | "Pending",
  ) => {
    const next = current === "Verified" ? "Pending" : "Verified";
    const res = await patchDistributorWhatsappStatus(distributorId, next);
    if (!res.ok) return showToast(res.message, "err");
    await loadData();
    showToast(`${res.data.name} WhatsApp marked ${next}.`, "ok");
  };

  const handleLogout = async () => {
    await logoutSession();
    setSession(null);
    setDemoState(null);
    setQueue([]);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!session) {
    return (
      <LoginScreen
        onAuthenticated={(newSession) => {
          setSession(newSession);
          void loadData();
        }}
      />
    );
  }

  const offlineBanner = (simulateOffline || queue.length > 0) && (
    <div className="border-b border-amber-200 bg-amber-50/90">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-amber-900 sm:px-6">
        <div className="flex items-center gap-2">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          <span>
            {simulateOffline
              ? "Offline mode active. New actions queue locally until reconnected."
              : `${queue.length} record(s) queued offline and ready to sync.`}
          </span>
        </div>
        {queue.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={simulateOffline || syncing}
            onClick={() => void handleSyncQueue()}
            className="h-7 border-amber-300 bg-white text-xs text-amber-900 hover:bg-amber-100"
          >
            <RefreshCw className={cn("h-3 w-3", syncing && "animate-spin")} />
            {syncing ? "Syncing..." : `Sync now (${queue.length})`}
          </Button>
        )}
      </div>
    </div>
  );

  const toastEl = toast && (
    <div className="fixed right-4 bottom-20 z-50 max-w-sm rounded-lg border bg-popover px-3.5 py-2.5 text-xs font-medium text-popover-foreground shadow-lg lg:bottom-6">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            toast.kind === "ok"
              ? "bg-emerald-500"
              : toast.kind === "warn"
                ? "bg-amber-500"
                : "bg-red-500",
          )}
        />
        <span>{toast.text}</span>
      </div>
    </div>
  );

  const headerActions = (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      {!isAdmin && (
        <ActiveGpsHeaderPill
          onOpen={() => {
            setEmployeeTab("home");
          }}
        />
      )}
      <Button
        type="button"
        variant={simulateOffline ? "secondary" : "outline"}
        size="sm"
        aria-label={simulateOffline ? "Offline mode active" : "Online"}
        onClick={() => setSimulateOffline((prev) => !prev)}
        className={cn(
          "h-8 px-2 text-xs sm:px-3",
          simulateOffline && "border-amber-200 bg-amber-100 text-amber-900 hover:bg-amber-200",
        )}
      >
        {simulateOffline ? (
          <>
            <WifiOff className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Offline</span>
          </>
        ) : (
          <>
            <Wifi className="h-3.5 w-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Online</span>
          </>
        )}
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Sign Out"
        onClick={() => void handleLogout()}
        className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground sm:px-3"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Sign Out</span>
      </Button>
    </div>
  );

  return (
    <GpsProvider onPointCaptured={handleLocationCaptured}>
      <div className="min-h-screen bg-background pb-[env(safe-area-inset-bottom)] text-foreground">
        {toastEl}

        {loading && !demoState ? (
          <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Connecting to Brivet API...</p>
          </div>
        ) : error && !demoState ? (
          <div className="mx-auto max-w-xl space-y-4 px-4 py-12 pt-[max(3rem,env(safe-area-inset-top))]">
            <Card className="border-red-200">
              <CardHeader>
                <div className="mb-2">
                  <StatusBadge status="Offline" />
                </div>
                <CardTitle className="text-lg">Backend API is not reachable</CardTitle>
                <CardDescription>{error}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Expected URL:{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                    {publicEnv.apiBaseUrl}
                  </code>
                </p>
                <Button type="button" onClick={() => void loadData()}>
                  <RefreshCw /> Retry Connection
                </Button>
              </CardContent>
            </Card>
            <GpsTrackerCard />
          </div>
        ) : demoState && viewMode === "employee" ? (
          /* ================= EMPLOYEE MOBILE / PWA VIEW ================= */
          <div className="min-h-screen bg-zinc-50/50">
            <header className="sticky top-0 z-30 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
              <div className="mx-auto flex min-h-14 max-w-2xl items-center justify-between gap-2 px-3.5 py-2 sm:px-4">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-900 text-white">
                    <Command className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-sm font-semibold tracking-tight">Brivet</span>
                  <Badge
                    variant="secondary"
                    className="hidden text-[11px] capitalize sm:inline-flex"
                  >
                    {session.user.role}
                  </Badge>
                </div>
                {headerActions}
              </div>
              {offlineBanner}
            </header>

            <main className="mx-auto max-w-2xl space-y-4 px-3.5 pt-4 pb-[max(6.25rem,calc(5rem+env(safe-area-inset-bottom)))] sm:px-4 sm:pt-5">
              <div className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3.5 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarFallback>{getInitials(activeEmployee?.name ?? "U")}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold leading-tight">
                      {activeEmployee?.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {activeEmployee?.email}
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  <StatusBadge status="Active" />
                </div>
              </div>

              {employeeTab === "home" && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-3">
                      <div className="space-y-1">
                        <CardDescription className="text-xs">
                          Today&apos;s Duty Status
                        </CardDescription>
                        <CardTitle className="text-xl">
                          {employeeOpenShift ? "You are On Duty" : "You are Off Duty"}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">
                          {employeeOpenShift
                            ? `Started at ${formatTime(employeeOpenShift.checkInAt)} · Manual timestamp`
                            : "Tap Start Duty to record your shift start."}
                        </p>
                      </div>
                      <StatusBadge status={employeeOpenShift ? "On Duty" : "Off Duty"} />
                    </CardHeader>
                    <CardContent>
                      <Button
                        type="button"
                        variant={employeeOpenShift ? "destructive" : "default"}
                        onClick={() => void handleDutyToggle()}
                        className="h-10 w-full"
                      >
                        <Clock3 />
                        {employeeOpenShift ? "End Duty" : "Start Duty"}
                      </Button>
                    </CardContent>
                  </Card>

                  <GpsTrackerCard />

                  <div className="grid grid-cols-3 gap-3">
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">My Visits</p>
                        <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
                          {employeeVisits.length}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">My Orders</p>
                        <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
                          {employeeOrders.length}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">Pending Sync</p>
                        <p className="mt-1 text-2xl font-semibold tracking-tight text-amber-700 tabular-nums">
                          {queue.length}
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEmployeeTab("visits")}
                      className="h-11 bg-background"
                    >
                      <Plus /> Log Visit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEmployeeTab("orders")}
                      className="h-11 bg-background"
                    >
                      <PackagePlus /> New Order
                    </Button>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-lg border bg-background px-3.5 py-3 text-xs text-muted-foreground">
                    <MapPinOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <p>
                      <span className="font-medium text-foreground">Starter scope:</span> attendance
                      and visits use manual timestamps. Live GPS above syncs to Admin Journey and
                      supports background tracking inside the Android APK.
                    </p>
                  </div>
                </div>
              )}

              {employeeTab === "attendance" && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                      <div className="space-y-1">
                        <CardTitle className="text-base">Attendance</CardTitle>
                        <CardDescription className="text-xs">
                          Manual Start / End Duty timestamps.
                        </CardDescription>
                      </div>
                      <StatusBadge status={employeeOpenShift ? "On Duty" : "Off Duty"} />
                    </CardHeader>
                    <CardContent>
                      <Button
                        type="button"
                        variant={employeeOpenShift ? "destructive" : "default"}
                        onClick={() => void handleDutyToggle()}
                        className="h-10 w-full"
                      >
                        <Clock3 />
                        {employeeOpenShift ? "End Duty Now" : "Start Duty Now"}
                      </Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Shift History</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {demoState.attendance
                        .filter((a) => a.userId === activeEmployee?.id)
                        .map((row) => (
                          <div
                            key={row.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3.5 py-2.5"
                          >
                            <div>
                              <p className="text-sm font-medium">{row.date}</p>
                              <p className="text-xs text-muted-foreground">
                                In: {formatTime(row.checkInAt)} · Out:{" "}
                                {row.checkOutAt ? formatTime(row.checkOutAt) : "Active"}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <StatusBadge
                                status={
                                  row.checkOutAt
                                    ? "Completed"
                                    : row.date === todayLocalDate()
                                      ? "On Duty"
                                      : "Pending"
                                }
                              />
                              <StatusBadge status={row.syncStatus} />
                            </div>
                          </div>
                        ))}
                      {demoState.attendance.filter((a) => a.userId === activeEmployee?.id)
                        .length === 0 && (
                        <p className="py-6 text-center text-xs text-muted-foreground">
                          No shifts logged yet.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {employeeTab === "visits" && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                      <div className="space-y-1">
                        <CardTitle className="text-base">Log Manual Visit</CardTitle>
                        <CardDescription className="text-xs">
                          No GPS stamp or photo required in Starter.
                        </CardDescription>
                      </div>
                      <StatusBadge status="Starter gated" />
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={(e) => void handleCreateVisit(e)} className="grid gap-3.5">
                        {visitError && (
                          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                            {visitError}
                          </p>
                        )}
                        <div className="grid gap-1.5">
                          <Label htmlFor="visit-outlet">Outlet Name *</Label>
                          <Input
                            id="visit-outlet"
                            value={visitOutlet}
                            onChange={(e) => setVisitOutlet(e.target.value)}
                            placeholder="e.g., GreenLeaf Wellness Clinic"
                          />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="grid gap-1.5">
                            <Label htmlFor="visit-contact">Contact Person *</Label>
                            <Input
                              id="visit-contact"
                              value={visitContact}
                              onChange={(e) => setVisitContact(e.target.value)}
                              placeholder="Full name"
                            />
                          </div>
                          <div className="grid gap-1.5">
                            <Label htmlFor="visit-phone">Phone</Label>
                            <Input
                              id="visit-phone"
                              value={visitPhone}
                              onChange={(e) => setVisitPhone(e.target.value)}
                              placeholder="Optional"
                            />
                          </div>
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor="visit-outcome">Outcome</Label>
                          <Select
                            value={visitOutcome}
                            onValueChange={(v) => setVisitOutcome(v as VisitOutcome)}
                          >
                            <SelectTrigger id="visit-outcome">
                              <SelectValue placeholder="Select outcome" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Order Discussed">Order Discussed</SelectItem>
                              <SelectItem value="Follow-up Scheduled">
                                Follow-up Scheduled
                              </SelectItem>
                              <SelectItem value="Product Demo">Product Demo</SelectItem>
                              <SelectItem value="General Check-in">General Check-in</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor="visit-notes">Notes</Label>
                          <Textarea
                            id="visit-notes"
                            rows={2}
                            value={visitNotes}
                            onChange={(e) => setVisitNotes(e.target.value)}
                            placeholder="Summary of discussion..."
                          />
                        </div>
                        <Button type="submit" className="h-10 w-full">
                          <Plus />
                          {simulateOffline ? "Queue Visit Offline" : "Save Visit"}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>

                  <div className="space-y-2.5">
                    {employeeVisits.map((visit) => (
                      <Card key={visit.id}>
                        <CardContent className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold">{visit.outletName}</p>
                              <p className="text-xs text-muted-foreground">
                                {visit.contactName} · {formatDateTime(visit.visitedAt)}
                              </p>
                            </div>
                            <StatusBadge status={visit.syncStatus} />
                          </div>
                          <p className="mt-2 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">{visit.outcome}:</span>{" "}
                            {visit.notes || "No notes added."}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {employeeTab === "orders" && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base">Create Order</CardTitle>
                      <CardDescription className="text-xs">
                        Add products and submit for admin review.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={(e) => void handleCreateOrder(e)} className="grid gap-3.5">
                        {orderError && (
                          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                            {orderError}
                          </p>
                        )}
                        <div className="grid gap-1.5">
                          <Label htmlFor="order-outlet">Outlet Name *</Label>
                          <Input
                            id="order-outlet"
                            value={orderOutlet}
                            onChange={(e) => setOrderOutlet(e.target.value)}
                            placeholder="e.g., Sunrise Mart"
                          />
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label>Products *</Label>
                            <button
                              type="button"
                              onClick={() =>
                                setOrderLines((prev) => [
                                  ...prev,
                                  { productId: demoState.products[0]?.id ?? "prd-1", quantity: 1 },
                                ])
                              }
                              className="text-xs font-medium text-foreground underline-offset-4 hover:underline cursor-pointer"
                            >
                              + Add line
                            </button>
                          </div>

                          {orderLines.map((line, index) => (
                            <div key={index} className="flex items-center gap-2">
                              <div className="min-w-0 flex-1">
                                <Select
                                  value={line.productId}
                                  onValueChange={(value) =>
                                    setOrderLines((prev) =>
                                      prev.map((l, i) =>
                                        i === index ? { ...l, productId: value } : l,
                                      ),
                                    )
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Choose product" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {demoState.products.map((p) => (
                                      <SelectItem key={p.id} value={p.id}>
                                        {p.name} ({formatInr(p.unitPrice)})
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <Input
                                type="number"
                                min={1}
                                max={999}
                                value={line.quantity}
                                onChange={(e) =>
                                  setOrderLines((prev) =>
                                    prev.map((l, i) =>
                                      i === index
                                        ? {
                                            ...l,
                                            quantity: Math.max(1, Number(e.target.value) || 1),
                                          }
                                        : l,
                                    ),
                                  )
                                }
                                className="w-20 text-center tabular-nums"
                              />
                              {orderLines.length > 1 && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label="Remove product line"
                                  onClick={() =>
                                    setOrderLines((prev) => prev.filter((_, i) => i !== index))
                                  }
                                  className="text-muted-foreground hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3.5 py-2.5 text-sm">
                          <span className="text-muted-foreground">Estimated Total</span>
                          <span className="text-base font-semibold tabular-nums">
                            {formatInr(orderDraftTotal)}
                          </span>
                        </div>

                        <Button type="submit" className="h-10 w-full">
                          <ShoppingCart />
                          {simulateOffline ? "Queue Order Offline" : "Submit Order"}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>

                  <div className="space-y-2.5">
                    {employeeOrders.map((order) => (
                      <Card key={order.id}>
                        <CardContent className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold">
                                {order.orderNumber} · {order.outletName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {order.lines.length} item(s) · {formatDateTime(order.createdAt)}
                              </p>
                            </div>
                            <StatusBadge status={order.status} />
                          </div>
                          <p className="mt-2 text-sm font-semibold tabular-nums">
                            {formatInr(order.totalAmount)}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {employeeTab === "profile" && (
                <div className="space-y-4">
                  <Card>
                    <CardContent className="flex items-center justify-between gap-4 p-5">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-11 w-11">
                          <AvatarFallback className="text-sm">
                            {getInitials(activeEmployee?.name ?? "U")}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <h2 className="text-base font-semibold">{activeEmployee?.name}</h2>
                          <p className="text-xs text-muted-foreground">{activeEmployee?.email}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {activeEmployee?.territoryLabel}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={activeEmployee?.status ?? "Active"} />
                    </CardContent>
                  </Card>
                  <BackendStatus />
                </div>
              )}
            </main>

            {/* Bottom 5-Tab Navigation */}
            <nav
              aria-label="Employee navigation"
              className="fixed right-0 bottom-0 left-0 z-30 border-t bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)] supports-[backdrop-filter]:bg-background/80"
            >
              <div className="mx-auto grid max-w-2xl grid-cols-5 px-1">
                {EMPLOYEE_TABS.map(({ id, label, icon: Icon }) => {
                  const active = employeeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setEmployeeTab(id)}
                      className={cn(
                        "flex min-h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer",
                        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                          active && "bg-zinc-900 text-white",
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        ) : demoState ? (
          /* ================= ADMIN VIEW (Figma Navy Sidebar Layout) ================= */
          <div className="flex min-h-screen w-full bg-[#F7F9FC]">
            {/* Desktop Sidebar */}
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-[#142E43] text-white lg:flex">
              <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F28C28] text-white shadow-sm">
                  <Command className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-[family-name:var(--font-manrope)] text-sm font-bold tracking-tight text-white">
                      BRIVET
                    </span>
                    <Badge className="h-4 rounded-full border-0 bg-white/15 px-1.5 text-[10px] font-medium capitalize text-white hover:bg-white/20">
                      {session.user.role}
                    </Badge>
                  </div>
                  <p className="truncate text-[11px] text-white/60">Field Operations</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-4">
                <p className="mb-2 px-2.5 text-[10px] font-semibold tracking-wider text-white/45 uppercase">
                  Workspace
                </p>
                <nav className="space-y-1" aria-label="Admin sidebar">
                  {ADMIN_TABS.map(({ id, label, icon: Icon }) => {
                    const active = adminTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setAdminTab(id)}
                        className={cn(
                          "flex h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors cursor-pointer",
                          active
                            ? "bg-white/12 text-white shadow-xs ring-1 ring-white/10"
                            : "text-white/70 hover:bg-white/6 hover:text-white",
                        )}
                      >
                        <Icon
                          className={cn("h-4 w-4", active ? "text-[#F28C28]" : "text-white/60")}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                        {active && (
                          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#F28C28]" />
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="border-t border-white/10 p-3">
                <div className="flex items-center gap-2.5 rounded-[10px] bg-white/6 px-2.5 py-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-[#F28C28] text-xs font-semibold text-white">
                      {getInitials(session.user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">{session.user.name}</p>
                    <p className="truncate text-[11px] text-white/60">{session.user.email}</p>
                  </div>
                </div>
              </div>
            </aside>

            {/* Mobile Drawer */}
            {drawerOpen && (
              <div className="fixed inset-0 z-40 flex lg:hidden">
                <div
                  className="fixed inset-0 bg-[#142E43]/50 backdrop-blur-[1px]"
                  onClick={() => setDrawerOpen(false)}
                />
                <aside className="relative z-50 flex w-64 flex-col bg-[#142E43] text-white shadow-xl">
                  <div className="flex h-14 items-center justify-between border-b border-white/10 px-4 pt-[env(safe-area-inset-top)]">
                    <div className="flex items-center gap-2 text-sm font-bold font-[family-name:var(--font-manrope)]">
                      <span className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-[#F28C28] text-white">
                        <Command className="h-3.5 w-3.5" />
                      </span>
                      BRIVET Admin
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close menu"
                      onClick={() => setDrawerOpen(false)}
                      className="text-white/80 hover:bg-white/10 hover:text-white"
                    >
                      <X />
                    </Button>
                  </div>
                  <nav className="flex-1 space-y-1 p-3">
                    {ADMIN_TABS.map(({ id, label, icon: Icon }) => {
                      const active = adminTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setAdminTab(id);
                            setDrawerOpen(false);
                          }}
                          className={cn(
                            "flex h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors cursor-pointer",
                            active
                              ? "bg-white/12 text-white"
                              : "text-white/70 hover:bg-white/6 hover:text-white",
                          )}
                        >
                          <Icon
                            className={cn("h-4 w-4", active ? "text-[#F28C28]" : "text-white/60")}
                          />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </nav>
                </aside>
              </div>
            )}

            {/* Main Content Column */}
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-30 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
                <div className="flex min-h-14 items-center justify-between gap-2 px-3.5 py-2 sm:px-6">
                  <div className="flex min-w-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDrawerOpen(true)}
                      aria-label="Open admin menu"
                      className="shrink-0 lg:hidden"
                    >
                      <Menu />
                    </Button>
                    <Separator orientation="vertical" className="hidden h-4 lg:block" />
                    <span className="truncate text-sm font-medium text-foreground">
                      {ADMIN_TITLES[adminTab].title}
                    </span>
                  </div>
                  {headerActions}
                </div>
                {offlineBanner}
              </header>

              <main className="w-full flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
                {/* Page Header (Figma Anatomy) */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                      {ADMIN_TITLES[adminTab].eyebrow}
                    </p>
                    <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight text-[#142E43] sm:text-[28px]">
                      {ADMIN_TITLES[adminTab].title}
                    </h1>
                    <p className="text-sm text-[#53697D]">{ADMIN_TITLES[adminTab].description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-9 items-center rounded-[10px] border border-[#DFE7EF] bg-white px-3 text-xs font-medium text-[#53697D] shadow-[0_1px_2px_rgba(20,46,67,0.03)]">
                      {new Date().toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    {adminTab === "dashboard" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9"
                        onClick={() => void loadData()}
                      >
                        <RefreshCw /> Refresh
                      </Button>
                    )}
                  </div>
                </div>

                {adminTab === "dashboard" && (
                  <AdminDashboardOverview
                    demoState={demoState}
                    onNavigate={setAdminTab}
                    onReviewOrder={handleOrderReview}
                  />
                )}

                {adminTab === "journey" && (
                  <AdminJourneyView
                    demoState={demoState}
                    onRefresh={loadData}
                    initialEmployeeId={journeyEmployeeId}
                  />
                )}

                {adminTab === "team" && (
                  <AdminTeamSection
                    demoState={demoState}
                    currentUserId={session.user.id}
                    newName={newName}
                    newEmployeeCode={newEmployeeCode}
                    newEmail={newEmail}
                    newPhone={newPhone}
                    newDistributor={newDistributor}
                    newPassword={newPassword}
                    newRole={newRole}
                    newTerritory={newTerritory}
                    teamError={teamError}
                    onNewNameChange={setNewName}
                    onNewEmployeeCodeChange={setNewEmployeeCode}
                    onNewEmailChange={setNewEmail}
                    onNewPhoneChange={setNewPhone}
                    onNewDistributorChange={setNewDistributor}
                    onNewPasswordChange={setNewPassword}
                    onNewRoleChange={setNewRole}
                    onNewTerritoryChange={setNewTerritory}
                    onAddTeamMember={handleAddTeamMember}
                    onChangeUserRole={handleChangeUserRole}
                    onToggleUserStatus={handleToggleUserStatus}
                    onViewLocation={(userId) => {
                      setJourneyEmployeeId(userId);
                      setAdminTab("journey");
                    }}
                  />
                )}

                {adminTab === "attendance" && <AdminAttendanceSection demoState={demoState} />}

                {adminTab === "visits" && <AdminVisitsSection demoState={demoState} />}

                {adminTab === "orders" && (
                  <AdminOrdersSection
                    demoState={demoState}
                    searchQuery={searchQuery}
                    onSearchQueryChange={setSearchQuery}
                    orderFilter={orderFilter}
                    onOrderFilterChange={setOrderFilter}
                    onReviewOrder={handleOrderReview}
                  />
                )}

                {adminTab === "reports" && (
                  <AdminReportsSection
                    demoState={demoState}
                    onDownload={(type) => {
                      void downloadReportCsv(type).then((res) => {
                        if (!res.ok) showToast(res.message, "err");
                      });
                    }}
                  />
                )}

                {adminTab === "distributors" && (
                  <AdminDistributorsSection
                    demoState={demoState}
                    onAddDistributor={handleAddDistributor}
                    onToggleWhatsappStatus={handleToggleDistributorWhatsapp}
                    onOpenOrders={() => setAdminTab("orders")}
                  />
                )}

                {adminTab === "settings" && <AdminSettingsSection demoState={demoState} />}
              </main>
            </div>
          </div>
        ) : null}
      </div>
    </GpsProvider>
  );
}
