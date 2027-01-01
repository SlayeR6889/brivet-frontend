"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  Clock3,
  Command,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  RefreshCw,
  Route,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wifi,
  X,
} from "lucide-react";
import { useAdminContext } from "@/components/admin/admin-context";
import { getInitials } from "@/components/admin/format";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { AdminPageSkeleton, FullPageLoader } from "@/components/ui/loader";
import { cn } from "@/lib/utils";

export const ADMIN_NAV_ITEMS: Array<{
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  eyebrow: string;
  title: string;
  description: string;
}> = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    eyebrow: "WORKSPACE",
    title: "Field operations overview",
    description: "Live overview of your field team, visits, and orders.",
  },
  {
    href: "/admin/gps",
    label: "GPS Tracking",
    icon: Route,
    eyebrow: "WORKSPACE",
    title: "GPS tracking",
    description: "Latest recorded employee locations and route capture details.",
  },
  {
    href: "/admin/employees",
    label: "Employees",
    icon: Users,
    eyebrow: "TEAM",
    title: "Employee directory",
    description: "Manage field employees, assignments and current duty status.",
  },
  {
    href: "/admin/history",
    label: "History",
    icon: Clock3,
    eyebrow: "FIELD ACTIVITY",
    title: "Location & shift history",
    description: "Daily check-in and check-out logs across your team.",
  },
  {
    href: "/admin/visits",
    label: "Clinic Visits",
    icon: ClipboardList,
    eyebrow: "FIELD ACTIVITY",
    title: "Clinic visits",
    description: "Store visits, license numbers, linked orders, and photo proof records.",
  },
  {
    href: "/admin/orders",
    label: "Orders",
    icon: ShoppingCart,
    eyebrow: "WORKSPACE",
    title: "Orders",
    description: "Review medicine orders, approve dispatch, and notify distributors.",
  },
  {
    href: "/admin/medicines",
    label: "Medicines",
    icon: Pill,
    eyebrow: "WORKSPACE",
    title: "Medicines",
    description: "Manage listed medicines, pricing, and availability for orders.",
  },
  {
    href: "/admin/reports",
    label: "Reports",
    icon: BarChart3,
    eyebrow: "EXPORTS",
    title: "Reports",
    description: "Download authenticated CSV exports from MongoDB.",
  },
  {
    href: "/admin/distributors",
    label: "Distributors",
    icon: Truck,
    eyebrow: "WORKSPACE",
    title: "Distributors",
    description: "Manage distributor coverage and WhatsApp contact details.",
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: Settings,
    eyebrow: "WORKSPACE",
    title: "Settings",
    description: "Workspace preferences, backend health, and security.",
  },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { session, demoState, loading, error, toast, reload, logout } = useAdminContext();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentMeta =
    ADMIN_NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? ADMIN_NAV_ITEMS[0]!;

  if (!session) {
    return (
      <FullPageLoader
        label="Loading Brivet Admin..."
        description="Verifying your administrator session"
      />
    );
  }

  if (loading && !demoState) {
    return (
      <div className="min-h-screen bg-[#F7F9FC]">
        <AdminPageSkeleton />
      </div>
    );
  }

  return (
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
            {ADMIN_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors",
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
                  {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#F28C28]" />}
                </Link>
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
              <div className="flex items-center gap-2 font-[family-name:var(--font-manrope)] text-sm font-bold">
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
              {ADMIN_NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors",
                      active
                        ? "bg-white/12 text-white"
                        : "text-white/70 hover:bg-white/6 hover:text-white",
                    )}
                  >
                    <Icon className={cn("h-4 w-4", active ? "text-[#F28C28]" : "text-white/60")} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#DFE7EF] bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-white/85">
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
              <span className="truncate text-sm font-medium text-[#142E43]">
                {currentMeta.label}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#BEE5D6] bg-[#E9F7F1] px-3 text-xs font-medium text-[#1E7E5A]">
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                Online
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void logout()}
                className="h-8 text-[#53697D] hover:text-[#142E43]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </Button>
            </div>
          </div>
        </header>

        <main className="w-full flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                {currentMeta.eyebrow}
              </p>
              <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight text-[#142E43] sm:text-[28px]">
                {currentMeta.title}
              </h1>
              <p className="text-sm text-[#53697D]">{currentMeta.description}</p>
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
              {pathname === "/admin/dashboard" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={() => void reload()}
                >
                  <RefreshCw /> Refresh
                </Button>
              )}
            </div>
          </div>

          {error && (
            <Card className="border-[#F7CFCF] bg-[#FEEFEF]">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-[#C03535]">
                <span>{error}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => void reload()}>
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          {demoState ? children : null}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className={cn(
            "fixed right-4 bottom-4 z-50 rounded-[12px] border px-4 py-2.5 text-sm font-medium shadow-lg",
            toast.kind === "ok" && "border-[#BEE5D6] bg-[#E9F7F1] text-[#1E7E5A]",
            toast.kind === "warn" && "border-[#F7D7B5] bg-[#FEF3E7] text-[#B86214]",
            toast.kind === "err" && "border-[#F7CFCF] bg-[#FEEFEF] text-[#C03535]",
          )}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
