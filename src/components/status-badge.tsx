import { CheckCircle2, Clock3, Cloud, CloudOff, MinusCircle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type BadgeVariant =
  | "Pending"
  | "Pending Sync"
  | "Approved"
  | "On Duty"
  | "Off Duty"
  | "Live GPS"
  | "Active"
  | "Completed"
  | "Rejected"
  | "Inactive"
  | "Synced"
  | "Starter gated"
  | "Draft"
  | "Offline";

const BADGE_MAP: Record<
  BadgeVariant,
  "warning" | "success" | "destructive" | "info" | "secondary"
> = {
  Pending: "warning",
  "Pending Sync": "warning",
  Approved: "success",
  "On Duty": "success",
  "Off Duty": "secondary",
  "Live GPS": "info",
  Active: "success",
  Completed: "success",
  Rejected: "destructive",
  Inactive: "destructive",
  Offline: "destructive",
  Synced: "info",
  "Starter gated": "secondary",
  Draft: "secondary",
};

function BadgeIcon({ status }: { status: BadgeVariant }) {
  const cls = "h-3 w-3 shrink-0";
  switch (status) {
    case "Approved":
    case "On Duty":
    case "Active":
    case "Completed":
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case "Live GPS":
      return <Cloud className={cls} aria-hidden="true" />;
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
    <Badge
      variant={BADGE_MAP[status]}
      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
    >
      <BadgeIcon status={status} />
      <span>{status}</span>
    </Badge>
  );
}
