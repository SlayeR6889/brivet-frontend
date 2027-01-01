"use client";

import type { ReactNode } from "react";
import { ArrowLeft, BarChart3, Clock3, Home, LogOut, Plus, Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

export type EmployeeNavTab = "home" | "history" | "report";

export function BrivetWordmark() {
  return (
    <div className="flex items-center gap-2">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F28C28] text-white shadow-[0_2px_8px_rgba(242,140,40,0.3)]"
        aria-hidden="true"
      >
        <Plus className="h-5 w-5 stroke-[2.8]" />
      </span>
      <span className="font-[family-name:var(--font-manrope)] text-base font-extrabold tracking-tight text-[#142E43]">
        BRIVET
      </span>
    </div>
  );
}

export function EmployeeHomeHeader({
  simulateOffline,
  onToggleOffline,
  onLogout,
  trailingSlot,
}: {
  simulateOffline: boolean;
  onToggleOffline: () => void;
  onLogout: () => void;
  trailingSlot?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DFE7EF] bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex min-h-14 max-w-2xl items-center justify-between gap-2 px-4 py-2">
        <BrivetWordmark />
        <div className="flex items-center gap-1.5">
          {trailingSlot}
          <button
            type="button"
            onClick={onToggleOffline}
            aria-label={simulateOffline ? "Offline mode active" : "Online"}
            className={cn(
              "inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
              simulateOffline
                ? "border-[#F7D7B5] bg-[#FEF3E7] text-[#B86214]"
                : "border-[#DFE7EF] bg-[#F7F9FC] text-[#142E43] hover:bg-[#EEF3F8]",
            )}
          >
            {simulateOffline ? (
              <>
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Offline</span>
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5 text-[#279B70]" aria-hidden="true" />
                <span className="hidden sm:inline">Online</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#DFE7EF] bg-white text-[#53697D] transition-colors hover:bg-[#F7F9FC] hover:text-[#142E43]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

export function EmployeeBackHeader({
  title,
  subtitle,
  onBack,
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightSlot?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DFE7EF] bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex min-h-14 max-w-2xl items-center justify-between gap-2 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#142E43] transition-colors hover:bg-[#F7F9FC]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-[family-name:var(--font-manrope)] text-base font-bold text-[#142E43]">
              {title}
            </h1>
            {subtitle && <p className="truncate text-[11px] text-[#53697D]">{subtitle}</p>}
          </div>
        </div>
        {rightSlot && <div className="shrink-0 pr-1">{rightSlot}</div>}
      </div>
    </header>
  );
}

export function NavyHeroCard({
  eyebrow,
  title,
  subtitle,
  icon,
  iconTone = "orange",
  pill,
  children,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  iconTone?: "orange" | "green" | "slate" | "white";
  pill?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const toneClass =
    iconTone === "green"
      ? "bg-[#279B70] text-white"
      : iconTone === "white"
        ? "bg-white/15 text-white"
        : iconTone === "slate"
          ? "bg-[#264660] text-white/90"
          : "bg-[#F28C28] text-white";

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-[20px] bg-[#142E43] p-5 text-white shadow-[0_12px_30px_rgba(20,46,67,0.18)]",
        className,
      )}
    >
      {/* Decorative curved arcs */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 180"
        className="pointer-events-none absolute -top-10 -right-10 h-44 w-44 opacity-[0.12]"
        fill="none"
      >
        <circle cx="90" cy="90" r="80" stroke="white" strokeWidth="1.5" />
        <circle cx="90" cy="90" r="56" stroke="white" strokeWidth="1.5" />
        <circle cx="90" cy="90" r="32" stroke="white" strokeWidth="1.5" />
      </svg>

      <div className="relative z-10 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {icon && (
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px]",
                  toneClass,
                )}
              >
                {icon}
              </span>
            )}
            {eyebrow && (
              <p className="text-[11px] font-semibold tracking-[0.12em] text-white/70 uppercase">
                {eyebrow}
              </p>
            )}
          </div>
          {pill && <div className="shrink-0">{pill}</div>}
        </div>

        <div>
          <div className="font-[family-name:var(--font-manrope)] text-[28px] leading-tight font-extrabold tracking-tight tabular-nums">
            {title}
          </div>
          {subtitle && <p className="mt-1.5 text-xs leading-relaxed text-white/75">{subtitle}</p>}
        </div>

        {children}
      </div>
    </section>
  );
}

export function HeroPill({
  label,
  tone = "slate",
}: {
  label: string;
  tone?: "green" | "amber" | "slate";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold",
        tone === "green"
          ? "bg-[#279B70]/25 text-[#A7F3D0]"
          : tone === "amber"
            ? "bg-[#F28C28]/25 text-[#FDE68A]"
            : "bg-white/15 text-white/85",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          tone === "green" ? "bg-[#34D399]" : tone === "amber" ? "bg-[#FBBF24]" : "bg-white/70",
        )}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

export function StatusCallout({
  tone,
  title,
  description,
  icon,
  action,
}: {
  tone: "green" | "amber" | "slate";
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  const styles =
    tone === "green"
      ? "border-[#BEE5D6] bg-[#E9F7F1] text-[#1E7E5A]"
      : tone === "amber"
        ? "border-[#F7D7B5] bg-[#FEF3E7] text-[#B86214]"
        : "border-[#DFE7EF] bg-[#EEF3F8] text-[#53697D]";

  return (
    <div className={cn("rounded-[14px] border px-3.5 py-3 text-xs", styles)}>
      <div className="flex items-start gap-2.5">
        {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          {description && <p className="mt-0.5 leading-relaxed opacity-90">{description}</p>}
          {action && <div className="mt-2">{action}</div>}
        </div>
      </div>
    </div>
  );
}

export function EmployeeBottomNav({
  activeTab,
  onSelect,
}: {
  activeTab: EmployeeNavTab;
  onSelect: (tab: EmployeeNavTab) => void;
}) {
  const items: Array<{ id: EmployeeNavTab; label: string; icon: typeof Home }> = [
    { id: "home", label: "Home", icon: Home },
    { id: "history", label: "History", icon: Clock3 },
    { id: "report", label: "Report", icon: BarChart3 },
  ];

  return (
    <nav
      aria-label="Employee navigation"
      className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#DFE7EF] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-3 px-3 py-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[14px] text-[11px] font-semibold transition-colors",
                active
                  ? "bg-[#142E43]/8 text-[#142E43]"
                  : "text-[#53697D] hover:bg-[#F7F9FC] hover:text-[#142E43]",
              )}
            >
              <Icon
                className={cn("h-5 w-5", active ? "text-[#F28C28]" : "text-[#53697D]")}
                aria-hidden="true"
              />
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
