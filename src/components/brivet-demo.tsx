"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Check,
  ClipboardList,
  Clock3,
  Command,
  Download,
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
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { getStoredSession, logoutSession, type AuthSession } from "@/lib/auth";
import {
  downloadReportCsv,
  fetchDemoBootstrap,
  patchOrderStatus,
  patchTeamMemberRole,
  patchTeamMemberStatus,
  postCheckIn,
  postCheckOut,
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
  "dashboard" | "journey" | "team" | "attendance" | "visits" | "orders" | "reports" | "settings";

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
  { id: "journey", label: "Journey", icon: Route },
  { id: "team", label: "Team", icon: Users },
  { id: "attendance", label: "Attendance", icon: Clock3 },
  { id: "visits", label: "Visits", icon: ClipboardList },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

const ADMIN_TITLES: Record<AdminTab, { title: string; description: string }> = {
  dashboard: { title: "Dashboard", description: "Live overview of your field team and orders." },
  journey: { title: "Journey", description: "End-to-end GPS trail and activity timeline." },
  team: {
    title: "Team Management",
    description: "Invite members, assign roles, and manage access.",
  },
  attendance: {
    title: "Attendance",
    description: "Daily check-in and check-out logs across your team.",
  },
  visits: { title: "Visits", description: "Manual outlet visit records submitted by field reps." },
  orders: { title: "Orders", description: "Search, filter, and review submitted field orders." },
  reports: { title: "Reports", description: "Download authenticated CSV exports from MongoDB." },
  settings: { title: "Settings", description: "Backend health, database status, and security." },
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
  const [newEmail, setNewEmail] = useState("");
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

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError(null);
    if (newName.trim().length < 2) {
      setTeamError("Enter the team member's full name.");
      return;
    }
    if (!newEmail.includes("@")) {
      setTeamError("Enter a valid email address.");
      return;
    }
    if (newPassword && newPassword.length < 8) {
      setTeamError("Password must be at least 8 characters (or leave blank for OTP-only).");
      return;
    }
    const res = await postTeamMember({
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      territoryLabel: newTerritory.trim() || "Assigned Zone",
      ...(newPassword ? { password: newPassword } : {}),
    });
    if (!res.ok) {
      setTeamError(res.message);
      return;
    }
    setNewName("");
    setNewEmail("");
    setNewPassword("");
    setNewRole("employee");
    setNewTerritory("");
    await loadData();
    showToast(`Added ${res.data.name} (${res.data.role}).`, "ok");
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

  const handleLogout = async () => {
    await logoutSession();
    setSession(null);
    setDemoState(null);
    setQueue([]);
  };

  const filteredOrders = useMemo(() => {
    if (!demoState) return [];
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
  }, [demoState, orderFilter, searchQuery]);

  const kpis = useMemo(() => {
    if (!demoState)
      return { activeUsers: 0, onDuty: 0, visits: 0, orderValue: 0, pendingOrders: 0 };
    return {
      activeUsers: demoState.users.filter((u) => u.role === "employee" && u.status === "Active")
        .length,
      onDuty: demoState.attendance.filter((a) => a.checkOutAt === null).length,
      visits: demoState.visits.length,
      orderValue: demoState.orders.reduce((sum, o) => sum + o.totalAmount, 0),
      pendingOrders: demoState.orders.filter((o) => o.status === "Pending").length,
    };
  }, [demoState]);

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
          /* ================= ADMIN VIEW (shadcn Sidebar-07 Layout) ================= */
          <div className="flex min-h-screen w-full bg-zinc-50/40">
            {/* Desktop Sidebar */}
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-zinc-50/80 lg:flex">
              <div className="flex h-14 items-center gap-2.5 border-b px-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-zinc-900 text-white">
                  <Command className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold tracking-tight">Brivet</span>
                    <Badge variant="secondary" className="h-4 px-1.5 text-[10px] capitalize">
                      {session.user.role}
                    </Badge>
                  </div>
                  <p className="truncate text-[11px] text-muted-foreground">Field Operations</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-4">
                <p className="mb-2 px-2 text-[11px] font-medium text-muted-foreground">Workspace</p>
                <nav className="space-y-0.5" aria-label="Admin sidebar">
                  {ADMIN_TABS.map(({ id, label, icon: Icon }) => {
                    const active = adminTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setAdminTab(id)}
                        className={cn(
                          "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors cursor-pointer",
                          active
                            ? "bg-zinc-200/75 text-zinc-950"
                            : "text-zinc-600 hover:bg-zinc-200/45 hover:text-zinc-950",
                        )}
                      >
                        <Icon
                          className={cn("h-4 w-4", active ? "text-zinc-950" : "text-zinc-500")}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="border-t p-3">
                <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>{getInitials(session.user.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{session.user.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {session.user.email}
                    </p>
                  </div>
                </div>
              </div>
            </aside>

            {/* Mobile Drawer */}
            {drawerOpen && (
              <div className="fixed inset-0 z-40 flex lg:hidden">
                <div
                  className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[1px]"
                  onClick={() => setDrawerOpen(false)}
                />
                <aside className="relative z-50 flex w-64 flex-col border-r bg-background shadow-xl">
                  <div className="flex h-14 items-center justify-between border-b px-4 pt-[env(safe-area-inset-top)]">
                    <div className="flex items-center gap-2 font-semibold text-sm">
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white">
                        <Command className="h-3.5 w-3.5" />
                      </span>
                      Brivet Admin
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close menu"
                      onClick={() => setDrawerOpen(false)}
                    >
                      <X />
                    </Button>
                  </div>
                  <nav className="flex-1 space-y-0.5 p-3">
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
                            "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors cursor-pointer",
                            active
                              ? "bg-zinc-200/75 text-zinc-950"
                              : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950",
                          )}
                        >
                          <Icon className="h-4 w-4" />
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

              <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
                {/* Page Header */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h1 className="text-2xl font-semibold tracking-tight">
                      {ADMIN_TITLES[adminTab].title}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      {ADMIN_TITLES[adminTab].description}
                    </p>
                  </div>
                  {adminTab === "dashboard" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void loadData()}
                    >
                      <RefreshCw /> Refresh
                    </Button>
                  )}
                </div>

                {adminTab === "dashboard" && (
                  <div className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <Card>
                        <CardHeader className="pb-2">
                          <CardDescription className="text-xs font-medium">
                            Active Field Users
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-semibold tracking-tight tabular-nums">
                            {kpis.activeUsers}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Across {demoState.users.length} total accounts
                          </p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2">
                          <CardDescription className="text-xs font-medium">
                            On Duty Right Now
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
                            {kpis.onDuty}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">Active open shifts</p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2">
                          <CardDescription className="text-xs font-medium">
                            Visits Logged
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-semibold tracking-tight tabular-nums">
                            {kpis.visits}
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Manual outlet check-ins
                          </p>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardHeader className="pb-2">
                          <CardDescription className="text-xs font-medium">
                            Total Order Value
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-semibold tracking-tight tabular-nums">
                            {formatInr(kpis.orderValue)}
                          </div>
                          <p className="mt-1 text-xs text-amber-700">
                            {kpis.pendingOrders} pending review
                          </p>
                        </CardContent>
                      </Card>
                    </div>

                    <Card>
                      <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-lg border bg-muted/60 text-foreground">
                            <Route className="h-5 w-5" />
                          </span>
                          <div>
                            <h2 className="text-sm font-semibold">End-to-End Employee Journey</h2>
                            <p className="text-xs text-muted-foreground">
                              {demoState.locations.length} GPS point(s) synced across{" "}
                              {new Set(demoState.locations.map((l) => l.userId)).size} employee(s)
                            </p>
                          </div>
                        </div>
                        <Button type="button" size="sm" onClick={() => setAdminTab("journey")}>
                          <Route /> Open Full Journey
                        </Button>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Recent Activity</CardTitle>
                        <CardDescription className="text-xs">
                          Latest audited actions across your workspace.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="divide-y">
                        {demoState.auditLogs.slice(0, 8).map((log) => (
                          <div
                            key={log.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-0 last:pb-0"
                          >
                            <div className="text-muted-foreground">
                              <span className="font-medium text-foreground">{log.actorName}</span>{" "}
                              {log.action.toLowerCase()}{" "}
                              <span className="font-medium text-foreground">{log.target}</span>
                            </div>
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>
                )}

                {adminTab === "journey" && (
                  <AdminJourneyView demoState={demoState} onRefresh={loadData} />
                )}

                {adminTab === "team" && (
                  <div className="space-y-6">
                    <Card>
                      <CardHeader className="pb-4">
                        <CardTitle className="text-base">Add Team Member</CardTitle>
                        <CardDescription className="text-xs">
                          Create an employee, manager, or admin account in MongoDB.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <form
                          onSubmit={(e) => void handleAddTeamMember(e)}
                          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                        >
                          <div className="grid gap-1.5">
                            <Label htmlFor="team-name">Full name</Label>
                            <Input
                              id="team-name"
                              value={newName}
                              onChange={(e) => setNewName(e.target.value)}
                              placeholder="Aarav Mehta"
                            />
                          </div>
                          <div className="grid gap-1.5">
                            <Label htmlFor="team-email">Email</Label>
                            <Input
                              id="team-email"
                              type="email"
                              value={newEmail}
                              onChange={(e) => setNewEmail(e.target.value)}
                              placeholder="name@brivet.com"
                            />
                          </div>
                          <div className="grid gap-1.5">
                            <Label htmlFor="team-role">Role</Label>
                            <Select
                              value={newRole}
                              onValueChange={(value) =>
                                setNewRole(value as "employee" | "admin" | "manager")
                              }
                            >
                              <SelectTrigger id="team-role">
                                <SelectValue placeholder="Select role" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="employee">Employee</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                                <SelectItem value="manager">Manager (reserved)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="grid gap-1.5">
                            <Label htmlFor="team-password">Initial password</Label>
                            <Input
                              id="team-password"
                              type="password"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="Optional (min 8 chars)"
                            />
                          </div>
                          <div className="grid gap-1.5">
                            <Label htmlFor="team-zone">Zone label</Label>
                            <Input
                              id="team-zone"
                              value={newTerritory}
                              onChange={(e) => setNewTerritory(e.target.value)}
                              placeholder="Optional territory"
                            />
                          </div>
                          <div className="flex items-end">
                            <Button type="submit" className="w-full">
                              <Plus /> Add Member
                            </Button>
                          </div>
                          {teamError && (
                            <p className="text-xs font-medium text-red-700 sm:col-span-2 lg:col-span-3">
                              {teamError}
                            </p>
                          )}
                        </form>
                      </CardContent>
                    </Card>

                    <Card className="overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/40 hover:bg-muted/40">
                            <TableHead>Member</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Role</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {demoState.users.map((u) => (
                            <TableRow key={u.id}>
                              <TableCell>
                                <div className="flex items-center gap-2.5">
                                  <Avatar className="h-8 w-8">
                                    <AvatarFallback>{getInitials(u.name)}</AvatarFallback>
                                  </Avatar>
                                  <span className="font-medium text-foreground">{u.name}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-muted-foreground">{u.email}</TableCell>
                              <TableCell>
                                {u.id === session.user.id ? (
                                  <Badge variant="secondary" className="capitalize">
                                    {u.role}
                                  </Badge>
                                ) : (
                                  <Select
                                    value={u.role}
                                    onValueChange={(value) =>
                                      void handleChangeUserRole(
                                        u.id,
                                        value as "employee" | "admin" | "manager",
                                      )
                                    }
                                  >
                                    <SelectTrigger
                                      aria-label={`Change role for ${u.name}`}
                                      className="h-8 w-[124px] text-xs capitalize"
                                    >
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="employee">Employee</SelectItem>
                                      <SelectItem value="admin">Admin</SelectItem>
                                      <SelectItem value="manager">Manager</SelectItem>
                                    </SelectContent>
                                  </Select>
                                )}
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={u.status} />
                              </TableCell>
                              <TableCell className="text-right">
                                {u.id !== session.user.id && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => void handleToggleUserStatus(u.id, u.status)}
                                  >
                                    {u.status === "Active" ? "Deactivate" : "Activate"}
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Card>
                  </div>
                )}

                {adminTab === "attendance" && (
                  <Card className="overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                          <TableHead>Date</TableHead>
                          <TableHead>Employee</TableHead>
                          <TableHead>Check In</TableHead>
                          <TableHead>Check Out</TableHead>
                          <TableHead>Location</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {demoState.attendance.map((a) => (
                          <TableRow key={a.id}>
                            <TableCell className="tabular-nums">{a.date}</TableCell>
                            <TableCell className="font-medium">{a.userName}</TableCell>
                            <TableCell className="tabular-nums">
                              {formatTime(a.checkInAt)}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              {a.checkOutAt ? formatTime(a.checkOutAt) : "—"}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status="Starter gated" />
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={a.checkOutAt ? "Completed" : "On Duty"} />
                            </TableCell>
                          </TableRow>
                        ))}
                        {demoState.attendance.length === 0 && (
                          <TableRow>
                            <TableCell
                              colSpan={6}
                              className="py-10 text-center text-sm text-muted-foreground"
                            >
                              No attendance records yet.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </Card>
                )}

                {adminTab === "visits" && (
                  <Card className="overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                          <TableHead>When</TableHead>
                          <TableHead>Employee</TableHead>
                          <TableHead>Outlet</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Outcome</TableHead>
                          <TableHead>Sync</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {demoState.visits.map((v) => (
                          <TableRow key={v.id}>
                            <TableCell className="text-muted-foreground tabular-nums">
                              {formatDateTime(v.visitedAt)}
                            </TableCell>
                            <TableCell className="font-medium">{v.userName}</TableCell>
                            <TableCell className="font-medium">{v.outletName}</TableCell>
                            <TableCell className="text-muted-foreground">{v.contactName}</TableCell>
                            <TableCell className="text-muted-foreground">{v.outcome}</TableCell>
                            <TableCell>
                              <StatusBadge status={v.syncStatus} />
                            </TableCell>
                          </TableRow>
                        ))}
                        {demoState.visits.length === 0 && (
                          <TableRow>
                            <TableCell
                              colSpan={6}
                              className="py-10 text-center text-sm text-muted-foreground"
                            >
                              No visits logged yet.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </Card>
                )}

                {adminTab === "orders" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative min-w-[220px] flex-1 max-w-sm">
                        <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                        <Input
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search outlet, employee, or ID..."
                          className="pl-9"
                        />
                      </div>
                      <Select
                        value={orderFilter}
                        onValueChange={(value) =>
                          setOrderFilter(value as "ALL" | "Pending" | "Approved" | "Rejected")
                        }
                      >
                        <SelectTrigger className="w-[150px]">
                          <SelectValue placeholder="All Statuses" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">All Statuses</SelectItem>
                          <SelectItem value="Pending">Pending</SelectItem>
                          <SelectItem value="Approved">Approved</SelectItem>
                          <SelectItem value="Rejected">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <Card className="overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/40 hover:bg-muted/40">
                            <TableHead>Order</TableHead>
                            <TableHead>Employee</TableHead>
                            <TableHead>Outlet</TableHead>
                            <TableHead>Total</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Review</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredOrders.map((o) => (
                            <TableRow key={o.id}>
                              <TableCell className="font-medium tabular-nums">
                                {o.orderNumber}
                              </TableCell>
                              <TableCell className="text-muted-foreground">{o.userName}</TableCell>
                              <TableCell>{o.outletName}</TableCell>
                              <TableCell className="font-medium tabular-nums">
                                {formatInr(o.totalAmount)}
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={o.status} />
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => void handleOrderReview(o.id, "Approved")}
                                    className="h-7 bg-emerald-600 px-2.5 text-xs hover:bg-emerald-700"
                                  >
                                    <Check className="h-3 w-3" /> Approve
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => void handleOrderReview(o.id, "Rejected")}
                                    className="h-7 border-red-200 px-2.5 text-xs text-red-700 hover:bg-red-50 hover:text-red-800"
                                  >
                                    <X className="h-3 w-3" /> Reject
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                          {filteredOrders.length === 0 && (
                            <TableRow>
                              <TableCell
                                colSpan={6}
                                className="py-10 text-center text-sm text-muted-foreground"
                              >
                                No orders match your filters.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </Card>
                  </div>
                )}

                {adminTab === "reports" && (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {(["attendance", "visits", "orders", "locations"] as const).map((type) => (
                      <Card key={type} className="group transition-colors hover:border-zinc-400">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base capitalize">{type} Report</CardTitle>
                          <CardDescription className="text-xs">
                            Authenticated CSV export with formula protection.
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              void downloadReportCsv(type).then((res) => {
                                if (!res.ok) showToast(res.message, "err");
                              });
                            }}
                            className="w-full"
                          >
                            <Download /> Download .csv
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                {adminTab === "settings" && (
                  <div className="space-y-5">
                    <BackendStatus />

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <ShieldCheck className="h-4 w-4 text-zinc-700" />
                          Database &amp; Auth Status
                        </CardTitle>
                        <CardDescription className="leading-relaxed">
                          Connected to <span className="font-medium text-foreground">MongoDB</span>{" "}
                          with rotating JWT tokens and server-side RBAC (<code>admin</code>,{" "}
                          <code>employee</code>, and <code>manager</code> ready). Only email-based
                          sign-in methods are enabled.
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  </div>
                )}
              </main>
            </div>
          </div>
        ) : null}
      </div>
    </GpsProvider>
  );
}
