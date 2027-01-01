import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export type SpinnerSize = "sm" | "md" | "lg";
export type SpinnerVariant = "orange" | "navy" | "white";

const SPINNER_SIZES: Record<SpinnerSize, string> = {
  sm: "h-4 w-4 border-2",
  md: "h-6 w-6 border-[2.5px]",
  lg: "h-9 w-9 border-[3px]",
};

const SPINNER_VARIANTS: Record<SpinnerVariant, string> = {
  orange: "border-[#F28C28]/25 border-t-[#F28C28]",
  navy: "border-[#142E43]/20 border-t-[#142E43]",
  white: "border-white/30 border-t-white",
};

interface BrivetSpinnerProps {
  size?: SpinnerSize;
  variant?: SpinnerVariant;
  label?: string;
  className?: string;
}

export function BrivetSpinner({
  size = "md",
  variant = "orange",
  label = "Loading",
  className,
}: BrivetSpinnerProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={label}
      className={cn(
        "inline-block shrink-0 animate-spin rounded-full",
        SPINNER_SIZES[size],
        SPINNER_VARIANTS[variant],
        className,
      )}
    />
  );
}

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-[10px] bg-[#EEF3F8]", className)}
    />
  );
}

interface FullPageLoaderProps {
  label?: string;
  description?: string;
}

export function FullPageLoader({
  label = "Loading Brivet...",
  description = "Preparing your workspace",
}: FullPageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen w-full flex-col items-center justify-center bg-[#F7F9FC] px-6 text-center"
    >
      <div className="flex flex-col items-center gap-4 rounded-[20px] border border-[#DFE7EF] bg-white px-8 py-7 shadow-xs">
        <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#F28C28] text-white shadow-sm">
          <Plus className="h-6 w-6 stroke-[3]" aria-hidden="true" />
        </span>
        <div className="flex items-center gap-2.5">
          <BrivetSpinner size="sm" variant="orange" label={label} />
          <p className="font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
            {label}
          </p>
        </div>
        <p className="text-xs text-[#53697D]">{description}</p>
      </div>
    </div>
  );
}

export function AdminPageSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading workspace"
      className="w-full space-y-5 p-4 sm:p-6"
    >
      {/* Header skeleton */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-36 rounded-full" />
      </div>

      {/* KPI strip skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="rounded-[16px] border border-[#DFE7EF] bg-white p-5 shadow-xs">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-3 h-8 w-20" />
            <Skeleton className="mt-2 h-3 w-32" />
          </div>
        ))}
      </div>

      {/* Main content card/table skeleton */}
      <div className="rounded-[16px] border border-[#DFE7EF] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div className="space-y-2">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-64 max-w-full" />
          </div>
          <Skeleton className="h-9 w-28 rounded-[10px]" />
        </div>
        <div className="space-y-3 border-t border-[#DFE7EF] pt-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="grid grid-cols-4 gap-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function EmployeeAppSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading employee app"
      className="min-h-screen bg-[#F7F9FC]"
    >
      {/* Mobile top bar */}
      <div className="flex h-16 items-center justify-between border-b border-[#DFE7EF] bg-white px-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-8 w-8 rounded-[10px] bg-[#F28C28]/25" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-8 w-16 rounded-full" />
      </div>

      <div className="mx-auto max-w-md space-y-4 p-4">
        {/* Profile row */}
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-44" />
          </div>
        </div>

        {/* Navy hero card skeleton */}
        <div className="rounded-[20px] bg-[#142E43] p-5 text-white">
          <div className="flex items-center justify-between">
            <div className="h-3 w-20 animate-pulse rounded bg-white/15" />
            <div className="h-6 w-20 animate-pulse rounded-full bg-white/15" />
          </div>
          <div className="mt-4 h-8 w-44 animate-pulse rounded-[10px] bg-white/20" />
          <div className="mt-2 h-3.5 w-52 animate-pulse rounded bg-white/15" />
          <div className="mt-5 h-12 w-full animate-pulse rounded-[12px] bg-[#F28C28]/70" />
        </div>

        {/* Action grid skeleton */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[16px] border border-[#DFE7EF] bg-white p-4">
            <Skeleton className="h-9 w-9 rounded-[10px]" />
            <Skeleton className="mt-3 h-4 w-24" />
            <Skeleton className="mt-1.5 h-3 w-20" />
          </div>
          <div className="rounded-[16px] border border-[#DFE7EF] bg-white p-4">
            <Skeleton className="h-9 w-9 rounded-[10px]" />
            <Skeleton className="mt-3 h-4 w-24" />
            <Skeleton className="mt-1.5 h-3 w-20" />
          </div>
        </div>

        {/* Mini stats card skeleton */}
        <div className="rounded-[16px] border border-[#DFE7EF] bg-white p-4">
          <Skeleton className="h-4 w-32" />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
