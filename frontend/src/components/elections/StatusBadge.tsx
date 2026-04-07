export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    ACTIVE:    { label: "Active",    cls: "badge-active"    },
    PENDING:   { label: "Upcoming",  cls: "badge-pending"   },
    CLOSED:    { label: "Closed",    cls: "badge-closed"    },
    CANCELLED: { label: "Cancelled", cls: "badge-cancelled" },
  };
  const cfg = map[status] ?? { label: status, cls: "badge-closed" };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full ${cfg.cls}`}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: "currentColor" }} />
      {cfg.label}
    </span>
  );
}
