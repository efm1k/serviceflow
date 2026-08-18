import { cn } from "@/lib/cn";

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const tone =
    status === "COMPLETED"
      ? "bg-emerald-50 text-ok"
      : status === "CANCELLED"
        ? "bg-slate-100 text-muted"
        : status === "CRITICAL" || status === "REOPENED"
          ? "bg-rose-50 text-critical"
          : status === "NEW" || status === "TRIAGE"
            ? "bg-sky-50 text-sky-800"
            : status === "WAITING_CLIENT" || status === "AWAITING_APPROVAL"
              ? "bg-amber-50 text-warn"
              : "bg-teal-50 text-accent-strong";
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", tone)}>
      {label}
    </span>
  );
}

export function PriorityBadge({ priority, label }: { priority: string; label: string }) {
  const tone =
    priority === "CRITICAL"
      ? "bg-rose-100 text-critical"
      : priority === "HIGH"
        ? "bg-orange-100 text-warn"
        : priority === "LOW"
          ? "bg-slate-100 text-muted"
          : "bg-blue-50 text-sky-900";
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", tone)}>
      {label}
    </span>
  );
}

export function SlaBadge({ state, text }: { state: string; text: string }) {
  const tone =
    state === "OVERDUE"
      ? "bg-rose-100 text-critical"
      : state === "NEAR_BREACH"
        ? "bg-amber-100 text-warn"
        : state === "FULFILLED"
          ? "bg-emerald-50 text-ok"
          : "bg-slate-100 text-ink";
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", tone)}>
      {text}
    </span>
  );
}
