import { CheckCircle2, Clock3, Cloud, CloudOff, MinusCircle, XCircle } from "lucide-react";

type BadgeVariant =
  | "Pending"
  | "Pending Sync"
  | "Approved"
  | "On Duty"
  | "Active"
  | "Completed"
  | "Rejected"
  | "Inactive"
  | "Synced"
  | "Starter gated"
  | "Draft"
  | "Offline";

const BADGE_STYLES: Record<BadgeVariant, string> = {
  Pending: "bg-amber-50 text-amber-800 ring-amber-200",
  "Pending Sync": "bg-amber-50 text-amber-800 ring-amber-200",
  Approved: "bg-teal-50 text-teal-800 ring-teal-200",
  "On Duty": "bg-teal-50 text-teal-800 ring-teal-200",
  Active: "bg-teal-50 text-teal-800 ring-teal-200",
  Completed: "bg-teal-50 text-teal-800 ring-teal-200",
  Rejected: "bg-red-50 text-red-700 ring-red-200",
  Inactive: "bg-red-50 text-red-700 ring-red-200",
  Offline: "bg-red-50 text-red-700 ring-red-200",
  Synced: "bg-blue-50 text-blue-700 ring-blue-200",
  "Starter gated": "bg-slate-100 text-slate-600 ring-slate-200",
  Draft: "bg-slate-100 text-slate-600 ring-slate-200",
};

function BadgeIcon({ status }: { status: BadgeVariant }) {
  const cls = "h-3.5 w-3.5 shrink-0";
  switch (status) {
    case "Approved":
    case "On Duty":
    case "Active":
    case "Completed":
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case "Pending":
    case "Pending Sync":
      return <Clock3 className={cls} aria-hidden="true" />;
    case "Rejected":
    case "Inactive":
      return <XCircle className={cls} aria-hidden="true" />;
    case "Offline":
      return <CloudOff className={cls} aria-hidden="true" />;
    case "Synced":
      return <Cloud className={cls} aria-hidden="true" />;
    default:
      return <MinusCircle className={cls} aria-hidden="true" />;
  }
}

export function StatusBadge({ status }: { status: BadgeVariant }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_STYLES[status]}`}
    >
      <BadgeIcon status={status} />
      <span>{status}</span>
    </span>
  );
}
